"use strict";
const FrostView = (() => {
  const T = THREE,
    pi = Math.PI,
    tau = pi * 2;
  const v = new T.Vector3();
  const { release } = Art;
  function markBar(c, x, y, w, active) {
    c.fillStyle = active ? "#ffdf88" : "#c4e7eb";
    for (const d of [-1, 1]) {
      const u = x + d * w * 0.5;
      c.beginPath();
      c.moveTo(u + d * 2, y + 2);
      c.lineTo(u + d * 8, y - 3);
      c.lineTo(u + d * 8, y + 7);
      c.closePath();
      c.fill();
    }
  }
  function cpuRenderer(gl) {
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return !!ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  }
  function circle(r, color, weight = 0.045, opacity = 0.95) {
    const g = new T.RingGeometry(r - weight, r, 72);
    const m = new T.Mesh(
      g,
      // The ring lies in one plane. Only one face can be seen at a time.
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: T.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      }),
    );
    m.rotation.x = -pi / 2;
    return m;
  }
  // The cached pass carries a half-alpha tag for open water. Keep only a
  // sparse list of unoccluded positions and return the backdrop to opaque.
  function reflections(pixels, w, h, mask = "") {
    const stride = 38,
      glints = [],
      rand = Art.random(125);
    const water = (i) => pixels[i] === 127 || pixels[i] === 128;
    let cell = -1;
    for (let y = 3; y < h - 3; y += stride) {
      for (let x = 6; x < w - 6; x += stride) {
        cell++;
        const u = x + Math.floor(rand() * stride),
          v = y + Math.floor(rand() * stride);
        if (u > w - 7 || v > h - 4) continue;
        const i = (v * w + u) * 4 + 3;
        const visible = mask
          ? mask.charCodeAt(cell >> 3) & (1 << (cell & 7))
          : water(i) && water(i - 24) && water(i + 24) && water(i - 8 * w) && water(i + 8 * w);
        if (visible) {
          glints.push([u, v, rand() * tau, 0.95 + rand() * 1.38, rand()]);
        }
      }
    }
    return glints;
  }
  return class View {
    constructor(game, canvas, overlay, showcase = false) {
      this.frostTint = new T.Color();
      this.game = game;
      this.showcase = showcase;
      // Antialias is fixed for the lifetime of a context. Query the
      // equipment studio first, reusing it when the player opens a panel.
      // Keep MSAA on hardware, portraits, captures and the fine preset.
      this.qualityKey = showcase ? "frost.showcase.quality" : "frost.quality";
      this.quality = showcase ? "fine" : "auto";
      try {
        const q = localStorage.getItem(this.qualityKey);
        if (q === "fast" || q === "fine" || q === "auto") this.quality = q;
      } catch {}
      const options = { powerPreference: "high-performance", alpha: true, antialias: true };
      let aa = true;
      if (this.quality !== "fine") {
        this.studio = new T.WebGLRenderer(options);
        aa = !cpuRenderer(this.studio.getContext());
      }
      const context = canvas.getContext("webgl2", { ...options, antialias: aa });
      if (!context) throw Error("WebGL 2 unavailable");
      this.gl = new T.WebGLRenderer({ canvas, context, alpha: true, powerPreference: "high-performance" });
      this.software = cpuRenderer(context);
      Art.configure(this.software);
      this.surfaces = new Map();
      this.feedback = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
      this.feedbackKey = this.qualityKey + ".feedback";
      this.chaseKey = this.qualityKey + ".camera";
      this.gleanKey = (showcase ? "showcase." : "") + FrostGlean.storage;
      this.gleanMode = 0;
      try {this.gleanMode=FrostGlean.prefs(localStorage.getItem(this.gleanKey));} catch{}
      this.lens3 = FrostChase.prefs();
      try {
        this.lens3 = FrostChase.read(localStorage.getItem(this.chaseKey));
        const level = localStorage.getItem(this.feedbackKey);
        if (level === "0" || level === "1" || level === "2") this.feedback = Number(level);
      } catch {}
      Art.detail = this.quality;
      if (this.software) {
        this.backdrop = document.createElement("canvas");
        this.backdrop.id = "backdrop";
        this.backdrop.setAttribute("aria-hidden", "true");
        this.backdrop.style.cssText = "position:fixed;inset:0;pointer-events:none;transform-origin:top left";
        canvas.before(this.backdrop);
        this.gl.setClearColor(0, 0);
      }
      this.gl.shadowMap.enabled = true;
      this.gl.shadowMap.autoUpdate = !this.software;
      this.gl.shadowMap.type = this.software ? T.BasicShadowMap : T.PCFShadowMap;
      this.overlay = overlay;
      this.ctx = overlay.getContext("2d");
      this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 105);
      this.cast = new T.Raycaster();
      this.floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
      this.build = false;
      this.vantage = 0;
      this.mood = 0;
      this.lens = { mag: 1, x: 0, y: 0 };
      this.t = 0;
      this.focus = { x: 0, z: 0 };
      this.selected = -1;
      this.resize();
      this.reset();
    }
    // Reuse the exact same orthographic pass generated from a pristine
    // harbor in software WebGL. Only scenery is static. Doors, people, the
    // gate, hero, particles, fog overlays, weather and controls remain live.
    // Wider cameras or any changed parcel use the ordinary live pass.
    async primeHarbor() {
      if (!this.software || this.showcase || this.build || !this.game.town) return;
      const p = FrostHarborPass;
      if (this.planSignature !== p.design || p.projection!==Art.vespers.profile() || !this.fitsHarborPass()) {
        const { s, period } = this.game;
        if (!this.surfaces.has(-1) && FrostCivic.changing(s, period)) {
          this.arrivalDay = s.civic.day;
          this.arrivalUntil = s.time + 9200;
          // Compile in parallel with the actual convoy. No forecast grants
          // a receipt. If the day has turned before first paint, construct
          // only the new season's panorama.
          if (this.gl.compileAsync) {
            try {
              const shaders = this.gl.compileAsync(this.scene, this.camera);
              const local = new Set();
              this.scene.traverseVisible(o => {
                const map = o.material?.map;
                if (map?.image && !map.isRenderTargetTexture) local.add(map);
              });
              for (const map of local) this.gl.initTexture(map);
              await shaders;
            } catch {
              // The normal draw handles an unavailable parallel compiler.
            }
          }
        }
        return;
      }
      try {
        const image = new Image();
        image.src = p.src;
        await image.decode();
        if (image.naturalWidth !== p.w || image.naturalHeight !== p.h) return;
        const glints = reflections(null, p.w, p.h, atob(p.mask));
        if (glints.length !== p.water) return;
        image.width = p.w;
        image.height = p.h;
        image.alt = "";
        this.surfaces.set(-1, {
          c: image,
          width: p.width,
          height: p.height,
          design: p.design,
          quality: this.quality,
          glints,
          baked: true,
        });
      } catch {
        // A missing or unsupported WebP must never block local saves.
      }
    }
    fitsHarborPass() {
      const aspect = this.w / this.h;
      return aspect >= 11.2 / Art.vespers.townHeight && aspect <= 2.4 + 1e-6;
    }
    resize() {
      const frame = FrostViewport.apply();
      this.uiScale = frame.scale;
      this.w = frame.w;
      this.h = frame.h;
      const pixels = this.w * this.h;
      // Text can use native display density without forcing the whole scene
      // through an expensive 4K pass. Fine quality opts into that on hardware.
      const densityScale = Math.max(1.25, devicePixelRatio * frame.scale);
      const ratio = Math.min(
        2,
        densityScale,
        Math.sqrt((!this.software && frame.scale > 1 ? 8294400 : 4147200) / pixels),
      );
      const target =
        this.quality === "fast"
          ? 0.75
          : this.quality === "fine"
            ? Math.max(1.5, ratio)
            : this.software
              ? Math.min(ratio, Math.max(1, Math.sqrt(990000 / pixels)))
              : ratio;
      const budget =
        this.quality === "fast"
          ? 1048576
          : this.quality === "fine"
            ? !this.software && frame.scale > 1
              ? 8294400
              : 5760000
            : this.software
              ? 2200000
              : 4147200;
      const density = Math.min(target, Math.sqrt(budget / pixels));
      if (this.chase) this.chase.pixel = density;
      if (this.stroll) this.stroll.base.pixel = density;
      const stage = (this.stroll || this.chase) && this.software
        ? Math.min(density, Math.sqrt((this.stroll ? 1e6 : 1.17e6) / pixels))
        : density;
      if (this.parley) this.parley.base.pixel = stage;
      this.gl.setPixelRatio(this.parley && this.software
        ? Math.min(stage,Math.sqrt(1210000/pixels)) : stage);

      const first = this.surfaces.get(-1);
      this.surfaces.clear();
      if (first?.baked && this.fitsHarborPass()) this.surfaces.set(-1, { ...first, quality: this.quality });
      if (!this.sparring) this.inspection?.resize();
      this.gl.setSize(this.w, this.h, false);
      this.overlay.width = this.w * ratio;
      this.overlay.height = this.h * ratio;
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    qualityMode(index) {
      const q = ["fast", "auto", "fine"][index];
      if (!q || q === this.quality) return;
      this.quality = q;
      Art.lighting.release(this);
      this.paving?.dispose();
      this.rangeGround?.userData.highlands?.water?.dispose();
      Art.detail = q;
      try {
        localStorage.setItem(this.qualityKey, q);
      } catch {}
      const resolution = q === "fast" ? 768 : q === "fine" ? 2048 : this.software ? 1280 : 1536;
      this.sun.shadow.mapSize.set(resolution, resolution);
      this.sun.shadow.dispose();
      this.sun.shadow.map = null;
      this.gl.shadowMap.needsUpdate = true;
      this.resize();
    }
    feedbackMode(level) {
      if (![0, 1, 2].includes(level)) return;
      this.feedback = level;
      if (!level) FrostVitality.clear();
      this.hold = 0;
      this.impulse = null;
      try {
        localStorage.setItem(this.feedbackKey, String(level));
      } catch {}
    }
    initActors(town) {
      this.units = new Map();
      this.waymarks = [];
      this.barrage = new Map();
      this.relief = null;
      this.items = new Map();
      this.lootLabels = [];
      this.fx = [];
      this.hold = this.freeAt = this.aftermath = this.impactId = 0;
      this.impulse = null;
      this.origin = this.focus;
      this.flare = null;
      this.finishStroke = null;
      this.text = [];
      this.gate = null;
      this.scene = new T.Scene();
      this.scene.userData.quay=town;
      if(!town)this.scene.userData.melee=new T.Vector3();
      this.treads = FrostFX.treads.create(this);
    }
    // A small practice stage owns its actors, contact FX and motion history.
    // No extra WebGL context, town, HUD, input, audio or world reset.
    static exhibition(game, host) {
      const stage = Object.create(this.prototype);
      Object.assign(stage, {
        game,
        exhibit: true,
        t: 0,
        software: host.software,
        quality: host.quality,
        feedback: host.feedback,
        pc: { numbers: 2 },
        gl: host.studio,
        frostTint: new T.Color(),
        focus: { x: 0, z: 0 },
        camera: new T.PerspectiveCamera(32, 1.7, 0.08, 48),
        actorsByArms: new Map(),
      });
      FrostCadence.reset(stage);
      stage.initActors(false);
      if (game.practice.mode === 4) stage.camera.position.set(6.08, 2.81, -0.36);
      else stage.camera.position.set(1.77, 2.81, 5.82);
      stage.camera.lookAt(0, 1.25, 0);
      stage.camera.updateMatrixWorld();
      stage.attachKnight(stage.readyKnight(game.s.equip));
      stage.ring = circle(0.58, 0xffd47e);
      stage.light = new T.PointLight(0xffeccf, 3.6, 4, 1.65);
      stage.scene.add(stage.light);
      return stage;
    }
    reset() {
      FrostVitality.clear();
      FrostCadence.reset(this);
      if (this.pacer) FrostPacerArt.clear(this);
      this.garrison?.release();
      this.garrison = null;
      this.arrivalDay = null;
      FrostRewind.forget(this);
      this.floorHit = null;
      this.guardArc = null;
      this.song = null;
      this.passage=null;
      this.boardDeck=null;
      this.court=this.duelLights=this.capstans=null;
      this.raidFx?.dispose();
      this.raidFx=null;
      this.raidCity?.dispose();
      this.raidCity=null;
      this.vigilCity?.dispose();
      this.vigilCity=null;
      this.watches=null;
      this.lampTrace=null;
      if (this.rangeSkiff) Art.skiff.reset(this);
      if (this.rangeHart) Art.rider.reset(this);
      this.rangeSkiff = this.rangeShoals = this.rangeFront = null;
      this.rangeSpoor = this.rangeTent = this.rangeDisplay = null;
      this.rangeHart = this.rangeFauna = this.breath = null;
      this.rangeScout = this.rangeKites = this.harborKite = null;
      this.rangeRoads = this.rangeGround = this.rangeSites = this.rangeCart = null;
      this.rangeMule = null;
      if (this.chase) FrostPursuit.stop(this);
      this.rangeSky = null;
      if (this.south) FrostSouth.stop(this);
      if (this.stroll) FrostPromenade.stop(this);
      if (this.scene) {
        this.clearRacks();
        this.mirror?.dispose();
        this.mirror = null;
        release(this.scene);
        this.hero = null;
        this.companion = null;
        this.gearwork = null;
        this.gearAim = null;
        this.silhouette = null;
        // These two lights are only replaced on entering town. Their parent
        // links would otherwise keep the entire retired harbor in memory.
        this.gateLight = this.torch = null;
        this.portLights = this.beacon = this.beam = this.houses = this.chimneys = this.people = null;
        this.trees = this.fleet = this.traffic = this.machines = null;
        this.cityTerrain = null;
        this.lockspan = null;
        this.posthouse = null;
        this.harborlife = null;
        this.seasonal = null;
        this.carillon = null;
        this.tidewheel = null;
        this.tribute = null;
        this.flagstaff = null;
        this.headland = null;

        this.sun.shadow.dispose();
        this.scene.environment?.dispose();
      }
      const zone = this.game.zone,
        town = this.game.town;
      this.northgate = null;
      this.ensign = null;
      this.flagCode = -1;
      this.planSignature = "";
      this.initActors(town);
      const fog = [0x60788d, 0x2d574e, 0x722820, 0x556a95, 0x264365, 0x171024, 0x775959, 0x244458, 0x193753, 0x273853][
        zone + 1
      ];
      this.scene.background = new T.Color(fog);
      this.scene.fog = new T.Fog(fog, 34, 55);
      this.sky = new T.HemisphereLight(0xa4c5ff, 0x795f5b, 1.29);
      this.scene.add(this.sky);
      const sun = (this.sun = new T.DirectionalLight(town ? 0xffdaaa : 0xbfd6ff, 1.93));
      sun.position.set(-9, 15, 7);
      sun.castShadow = true;
      Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
      sun.shadow.camera.updateProjectionMatrix();
      const size =
        this.quality === "fast" ? 768 : this.quality === "fine" ? 2048 : this.software ? 1280 : 1536;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.normalBias = 0.027;
      sun.shadow.bias = -0.00028;
      this.scene.add(sun, sun.target);
      this.gl.shadowMap.needsUpdate = true;
      const rim = (this.rim = new T.DirectionalLight(0x83bcff, 1.46));
      rim.position.set(1, 4, -7);
      this.scene.add(rim);
      this.landscape = new T.Group();
      this.scene.add(this.landscape);
      this.monuments = null;
      this.freight = null;
      if (FrostCrates.stacks(this.game).length) {
        this.freight = Art.freight(this);
        this.scene.add(this.freight);
      }
      const trail = this.game.trail;
      if (FrostPhysics.training(this.game)) {
        this.monuments = Art.buttress(this.game);
        this.scene.add(this.monuments);
      }
      if (this.game.delve) {
        this.monuments = Art.tribute(this.game);
        this.scene.add(this.monuments);
        this.planSignature = "canal/" + zone + "/" + this.game.delve.seed;
        const shade = [0x194552, 0x5a2d32, 0x212d50][zone];
        this.scene.background.set(shade);
        this.scene.fog.color.set(shade);
        this.sky.color.set([0xaee6e9, 0xffc5a8, 0xbacadf][zone]);
        this.sky.groundColor.set([0x4f7572, 0x824436, 0x615984][zone]);
        this.rim.color.set([0x60fcd9, 0xff7029, 0x65b9ff][zone]);
        this.rim.intensity = 1.78;
        sun.position.multiplyScalar(5.7);
        Object.assign(sun.shadow.camera, { left: -73, right: 73, top: 73, bottom: -73, far: 240 });
        sun.shadow.camera.updateProjectionMatrix();
        sun.shadow.bias = -0.00009;
      }
      if (trail) {
        this.planSignature = ["road", trail.region, Number(!!trail.night), trail.seed].join("/");
        this.monuments = Art.toll(trail, this);
        this.scene.add(this.monuments);
      }
      if (this.game.practice?.sluice) {
        const gate = this.game.practice.sluice.gate;
        const fence = (this.monuments = Art.floodgate(gate));
        fence.position.set(gate.x, 0, gate.z);
        fence.rotation.y = gate.yaw;
        fence.userData.plank = (_, i) => fence.userData.slats[i];
        const advance = fence.userData.advance;
        fence.userData.advance = () => advance(this.game.time);
        this.scene.add(fence);
      }
      if (this.game.siege) {
        this.planSignature = "rampart/" + JSON.stringify(this.game.s.buildings.slice(0, 7));
        this.monuments = Art.defenses(this.game);
        this.scene.add(this.monuments);
      }
      if (this.game.wreck) this.planSignature = "distress/" + this.game.wreck.port;
      if (this.backdrop && !this.chase && !this.liveArrival) this.backdrop.hidden = !!this.game.range;
      const terrain = this.game.range ? Art.highlands.build(this) : this.game.gale ? Art.headland.scene(this.game) : this.game.raid ? Art.raidCity.scene(this.game) : this.game.abbey ? Art.abbeyShore.scene(this.game) : this.game.prism ? Art.mirrorCourt.scene(this.game) : this.game.boarding ? Art.prizeDeck.scene(this.game) : this.game.vigil ? Art.vigilCity.scene(this.game) : this.game.caravan?Art.upland.scene(this.game):this.game.finale
        ? Art.aurora.shore()
        : this.game.delve
          ? Art.canals.scene(this.game)
          : this.game.wreck
            ? Art.adrift(this.game)
            : this.game.siege
              ? Art.rampart(this.game)
              : trail
                ? Art.crossing(trail)
                : zone === 4
                  ? Art.observatory()
                  : zone === 3
                    ? Art.seaFort()
                    : Art.terrain(zone, town);
      // In the software overhead path the city is already a backdrop,
      // behind the actors. Never bake a hole at the initial position.
      if (this.game.delve && !this.software) this.monuments.userData.aperture(terrain);
      this.landscape.add(terrain);
      this.paving = terrain.userData.paving;
      this.fire = this.paving && !this.game.gale && !this.game.raid && !this.game.prism ? Art.braziers(zone, terrain.userData.firepots, this.software && this.quality !== "fine") : null;
      if (this.fire) this.scene.add(this.fire);
      this.seaTime = terrain.userData.seaTime;
      this.roadSurface = terrain.userData.roadSurface;
      this.cityTerrain = town ? terrain : null;
      this.water = terrain.userData.water;
      this.shimmer = null;
      this.lamps = [];
      const light = (x, y, z, c, n, d) => {
        const l = new T.PointLight(c, n, d, 1.65);
        l.position.set(x, y, z);
        this.scene.add(l);
        return l;
      };
      if (town) {
        this.gate = Art.gate();
        this.landscape.add(this.gate);
        this.scene.add(this.gate.userData.rotor);
        this.gateLight = light(4.2, 2.2, -2.81, 0x73b5c6, 19, 5.43);
        this.torch = light(-4.14, 1.84, 1.78, 0xff7223, 41, 7);
        this.lamps = [light(-4.3, 2.5, -3.7, 0xff9038, 27, 6), light(4.65, 2, 1.92, 0xff8d32, 39, 5.8)];
        for (const l of this.lamps) l.userData.strength = l.intensity;
        this.city();
      } else if (this.game.range) {
        this.planSignature = "reach";
        this.rangeGround = terrain;
        // Both F2 and F3 use this horizon. Build the islands during loading
        // and let the scene own their geometry and cloud texture until reset.
        this.rangeSky = Art.highlands.backdrop();
        this.rangeSky.visible = false;
        this.scene.add(this.rangeSky);
        this.rangeSites = Art.waystones.build(this);
        this.rangeRoads = Art.lanternRoad.build(this);
        this.rangeCart = Art.wayfarers.build(this);
        this.rangeFauna = Art.wildlife.build(this);
        this.rangeHart = Art.hart.build(this);
        this.breath = Art.breath.build(this);
        this.scene.add(this.breath);
        this.rangeDisplay = Art.hart.build(this);
        this.rangeTent = Art.bivouac.build(this);
        this.rangeSpoor = Art.spoor.build(this);
        this.rangeSkiff = Art.skiff.build(this);
        this.rangeShoals=Art.shoals.build(this);
        this.rangeFront = Art.soundfront.build(this);
        this.scene.add(this.rangeSkiff, this.rangeShoals, this.rangeFront);
        this.scene.add(this.rangeDisplay,this.rangeTent,this.rangeSpoor);
        this.scene.add(this.rangeSites, this.rangeRoads, this.rangeCart, this.rangeFauna, this.rangeHart);
      } else if (this.game.gale) {
        this.headland = terrain;
        Art.headland.light(this, light);
      } else if(this.game.abbey){
        Art.abbeyShore.light(this, light);
        this.capstans = Art.capstans.create(this);
      } else if(this.game.prism){
        this.court=terrain;
        Art.mirrorCourt.light(this,light);
        // The arch remains on the static layer. The glass remembers each
        // light independently, even when software caches the masonry.
        if(this.software)this.scene.add(terrain.getObjectByName("Three bearings in the silver"));
      } else if(this.game.boarding){
        Art.prizeDeck.light(this,light);
        this.boardDeck=Art.boarding.deck(this,terrain);
      } else if(this.game.raid){
        const {at,level,tiles,route,keels}=this.game.raid;
        this.planSignature="raid/"+JSON.stringify([at,level,route,tiles,FrostCivic.season(this.game.s.civic),keels]);
        this.raidCity=Art.raidCity.create(this,terrain);
        this.raidCity.light(this,light);
        this.raidFx=FrostFX.raid.create(this);
      } else if(this.game.vigil){
        const {chapter,festive}=this.game.vigil;
        this.planSignature="night/"+chapter+"/"+Number(festive)+"/"+JSON.stringify(this.game.s.buildings);
        this.vigilCity=Art.vigilCity.create(this,terrain);
        this.watches=Art.watchlights.make(this);
      } else if(this.game.caravan){
        this.planSignature="upland/"+zone;
        this.passage=Art.passage.create(this);
      } else if (this.game.finale) {
        this.planSignature = "polar";
        this.sky.color.set(0xa9d4ee);
        this.sky.groundColor.set(0x575779);
        this.rim.color.set(0x74e9ff);
        this.rim.intensity = 2.36;
        this.rim.position.set(2, 5, -9);
        sun.color.set(0xffdfaf);
        sun.position.set(-9, 16, 7);
        for (const s of [-1, 1]) {
          light(s * 10.33, 2.28, -1.82, 0xff8735, 51, 8.19);
          light(s * 5.476, 2.631, 7.986, 0xff974c, 32, 7.74);
        }
        this.song = Art.unchained.create(this);
      } else if (trail) {
        Art.ruins.light(this, light);
      } else if (!this.game.delve) {
        const color = [0xffab51, 0xff5418, 0xf1b57c, 0xff781e, 0x9754ff, 0xff8f33, 0xff9542][zone];
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            light(
              x * (zone === 3 || this.game.siege || this.game.wreck ? 9.97 : 7),
              2.4,
              z * 7,
              color,
              52,
              9,
            );
        if (this.game.wreck) {
          this.sun.color.set(0xffe6c9);
          this.sun.position.set(-7, 17, 6);
          this.rim.color.set(0x72d2ff);
          this.rim.intensity = 2.11;
          this.rim.position.set(5, 6, -11);
          this.sky.color.set(0xb5d5f5);
          this.sky.groundColor.set(0x856469);
          for (const s of [-1, 1]) light(s * 10.661, 2.417, 0, 0xff9037, 59, 8.34);
        }
        if (this.game.siege) {
          this.sun.color.set(0xffdeae);
          this.sun.position.set(-11, 12, 6);
          this.rim.color.set(0xff8852);
          this.rim.intensity = 1.862;
          this.rim.position.set(4, 4, -11);
          this.sky.color.set(0xace8ff);
          this.sky.groundColor.set(0x7071a2);
          for (const s of [-1, 1]) light(s * 10.33, 2, 0, 0xff9041, 44, 7.69);
        }
        if (zone === 4) {
          this.rim.color.set(0xc097ff);
          this.rim.intensity = 2.28;
          this.sun.color.set(0xffdaae);
          for (const side of [-1, 1]) light(side * 9.88, 3.6, 1.2, 0xe78444, 45, 8);
        }
        if (zone === 3) {
          this.rim.color.set(0x85fff6);
          this.rim.intensity = 1.8;
          for (const s of [-1, 1]) light(s * 9.96, 2.42, 0, 0xff8a37, 36, 8);
        }
      }
      Art.vespers.ignite(this);
      this.standard = null;
      this.raiseStandard();
      const shower = zone === 0 && Art.vespers.arena(this.game) ? this.paving?.rain() : null;
      this.weather = FrostFX.weather(zone, terrain.userData.firepots, shower);
      if (shower) this.scene.userData.rain = new T.Vector2(1, 0);
      this.scene.add(this.weather);
      this.light = light(0, 2, 1, 0xffeccf, 3.6, 4);
      this.dress();
      this.ring = this.game.range ? Art.wayneedle.build() : circle(0.86, 0xffd47e, 0.033);
      this.ring.position.y = 0.047;
      this.scene.add(this.ring);
      this.garrison = Art.garrison(this.game);
      this.waylight=Art.waylight.create(this);
      this.battleflag = this.galeFx = null;
      if (this.game.gale) FrostGaleArt.mount(this);
      if (this.game.moot) {
        if (!this.game.gale) FrostStreamerArt.mount(this);
        FrostBattleflagArt.mount(this);
        if (this.game.moot.tour) FrostWayfireArt.mount(this);
      }
      this.duelLights=Art.prism.create(this);
      this.focus = { x: this.game.h.x, z: this.game.h.z };
      if (!town && this.lens3.enabled) FrostPursuit.start(this);
      this.cameraStep(1);
    }
    raiseStandard() {
      if (this.standard) release(this.standard);
      this.standard = null;
      if (this.game.range || this.game.s.company.banner < 0) return;
      const m = Art.traffic.standard(this.game.s.company, FrostCompany.badge(this.game.s)),
        town = this.game.town;
      m.position.set(town ? 0.933 : -3.14, town ? 0.065 : 0.02, town ? -3.295 : this.game.h.z + 1.246);
      m.rotation.y = town ? 0.285 : 0.46;
      if (!town) m.scale.setScalar(0.823);
      this.standard = m;
      this.scene.add(m);
      this.gl.shadowMap.needsUpdate = true;
    }
    flags() {
      if (!this.game.town) return;
      const code = FrostHeraldry.worn(this.game.s.bastion.device, FrostHeraldry.gate);
      if (this.flagCode === code) return;
      if (this.ensign) release(this.ensign);
      this.flagCode = code;
      const f = new Art.Form();
      for (const s of [-1, 1]) {
        if (!code) Art.flag(f, 3.38 * s, -6.49, 4.16);
        else {
          const pole = Art.emblems.banner(code, true, s);
          pole.position.set(3.38 * s, 0, -6.49);
          f.group.add(pole);
        }
      }
      this.ensign = code ? f.bake() : Art.patina?.bake(f) ?? f.bake();
      this.landscape.add(this.ensign);
      this.gl.shadowMap.needsUpdate = true;
      this.stampHarbor();
    }
    // A keyed off-scene actor retains the old item's nicks and cloth.
    // Only the worn set and up to three carried pairs can enter this map.
    // Any ordinary wardrobe change or a scene reset invalidates it all.
    clearRacks() {
      if (!this.actorsByArms) return;
      for (const entry of this.actorsByArms.values()) {
        if (entry.actor !== this.hero) release(entry.actor);
      }
      this.actorsByArms.clear();
    }
    armsKey(equip) {
      return JSON.stringify(
        [0, 9].map((slot) => {
          const q = equip[slot];
          const m = FrostArsenal.profile(q);
          return [
            q.kit,
            q.tier,
            q.plus,
            q.soul,
            m.skin,
            m.dye,
            m.polish,
            m.hallmark,
            m.weight,
            m.sole,
            m.edging,
            m.stones,
          ];
        }),
      );
    }
    forgeKnight(equip) {
      return Art.contours.actor(() =>
        Art.warrior(-1, -1, FrostLivery.wear(this.game.s, equip), false, this.game.s.tide, {
          likeness: FrostLikeness.read(this.game.s),
          raidBadge: Art.raidBadge?.worn(this.game.s),
          ornament: this.game.s.prism?.mantle,
          regalia: this.game.s.bastion,
          talisman: FrostTalismans.outfit(this.game.s),
          gadget: this.game.practice ? null : FrostGadgets.equipped(this.game.s),
        }),
      );
    }
    readyKnight(equip) {
      const key = this.armsKey(equip);
      if (this.actorsByArms.has(key)) return this.actorsByArms.get(key);
      const actor = this.forgeKnight(equip);
      let outline = null;
      if (this.game.zone >= 3 || this.game.delve || this.game.caravan || this.game.boarding || this.game.abbey || this.game.gale || this.game.prism) {
        // Draw a sparse silhouette only where an obstruction already filled
        // the depth buffer. Visible fragments are painted by the knight last.
        actor.traverse((o) => {
          if (o.isGroup) o.renderOrder = 3;
        });
        const rig = actor.children.find((o) => o.isMesh && o.geometry.attributes.finish);
        const ink = new T.ShaderMaterial({
          depthFunc: T.GreaterDepth,
          depthWrite: false,
          vertexShader: `
            varying float rim;
            void main(){
              vec3 n=normalize(normalMatrix*normal);
              rim=pow(1.-abs(n.z),2.);
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }
          `,
          fragmentShader: `
            varying float rim;
            void main(){
              if(rim<.46&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),3.)>.5) discard;
              gl_FragColor=vec4(mix(vec3(.86,.48,.146),vec3(1.,.983,.76),rim),1.);
              #include <colorspace_fragment>
            }
          `,
        });
        outline = new T.Mesh(rig.geometry, ink);
        // The counter-outline borrows the live rig's geometry.
        outline.userData.surfaceCopy = rig;
        outline.renderOrder = -1;
        actor.add(outline);
      }
      const entry = { actor, outline };
      this.actorsByArms.set(key, entry);
      return entry;
    }
    attachKnight(entry) {
      if (this.rangeSkiff) Art.skiff.reset(this);
      if (this.rangeHart) Art.rider.reset(this);
      this.hero?.removeFromParent();
      this.hero = entry.actor;
      this.silhouette = entry.outline;
      this.scene.add(this.hero);
      this.hero.userData.pose(FrostFencing.pose(this.game), this.t, this.game);
    }
    drawArms() {
      const next = this.actorsByArms.get(this.armsKey(this.game.s.equip));
      if (next) this.attachKnight(next);
      else this.dress();
    }
    dress() {
      if (this.rangeSkiff) Art.skiff.reset(this);
      if (this.rangeHart) Art.rider.reset(this);
      this.flags();
      this.clearRacks();
      if (this.hero) release(this.hero);
      this.actorsByArms = new Map();
      const { s, town } = this.game;
      this.attachKnight(this.readyKnight(FrostRange.outfit(this.game)));
      Art.likeness.avatar(this);
      if (!town)
        for (let i = 0; i < FrostKits.count; i++) {
          if (!s.kits.plans[i]) continue;
          const v = FrostKits.hands(s, i);
          if (!v || v.worn || v.locked) continue;
          const gear = s.equip.slice();
          for (const q of v.pair) gear[q.j] = q.next;
          this.readyKnight(gear);
        }
    }
    // A flag change, a bridge refit and a full rebuild share the same
    // scenery key for the reflection, snapshots and software backdrop.
    stampHarbor() {
      const { s } = this.game;
      const fleet = s.saga.ship ? Art.crosswind.colors(s) : null;
      this.planSignature =
        FrostCivic.panorama(s, this.civicSignature) +
        Art.lockspan.stamp(s) +
        Art.posthouse.stamp(s) +
        Art.seasonal.stamp(s) +
        Art.carillon.stamp(s) +
        Art.tidewheel.stamp(s) +
        (s.flagstaff?.level ? "/quay-arm" : "") +
        (s.kites?.display >= 0 ? "/kite/" + s.kites.display : "") +
        (fleet ? "/fleet/" + fleet.proa + "/" + fleet.lamp : "");
      return fleet;
    }
    // Only oblique software panoramas include the carts and warning
    // lamps in the depth-tested pass. Compare the actual visible routes
    // across a full scene reset too, when there are no old actors to diff.
    stampCrowd() {
      if (!this.software) return;
      this.crowdSignature = this.people.children
        .map((actor) => actor.userData.route)
        .filter(Boolean)
        .sort()
        .join("|");
    }
    refreshCity() {
      Art.tributes.install(this);
      if (
        Art.carillon.changed(this) || Art.tidewheel.changed(this) ||
        Art.seasonal.changed(this) || Art.posthouse.changed(this)
      ) return this.city();
      if (this.civicSignature !== FrostCivic.streets(this.game.s)) return this.city();
      if (this.people?.userData.refresh()) {
        this.stampCrowd();
        if (this.stroll?.inspect && !this.stroll.inspect.parent) this.stroll.inspect = null;
        this.gl.shadowMap.needsUpdate = true;
      }
      this.workshops();
    }
    workshops() {
      const { s } = this.game;
      const inactive = new Set(
        FrostWatch.running(s)
          ? s.buildings.filter((b) => b.type >= 8 && FrostWatch.closed(b)).map((b) => b.site)
          : [],
      );
      for (const hub of this.machines.children) hub.userData.stopped = inactive.has(hub.userData.site);
      for (const plume of this.chimneys.children) plume.visible = !inactive.has(plume.userData.site);
    }
    city() {
      const { tide, saga } = this.game.s;
      this.civicSignature = FrostCivic.streets(this.game.s);
      const fleet = this.stampHarbor();
      if (this.fleet) release(this.fleet);
      if (saga.ship) this.fleet = Art.flotilla(saga, fleet);
      else {
        const launch = new Art.Form();
        Art.ship(launch, 26.49, 0.614, 1, 1);
        this.fleet = launch.bake();
      }
      this.landscape.add(this.fleet);
      if (this.northgate) release(this.northgate);
      this.northgate = this.game.s.lanes?.stamps ? Art.northgate.build(this) : null;
      if (this.northgate) this.landscape.add(this.northgate);
      if (this.beam) release(this.beam);
      if (this.beacon) release(this.beacon);
      this.beacon = this.beam = null;
      const accent = Art.lampwork.install(this);
      if (tide.tower) {
        this.beacon = Art.beacon(tide,false,accent);
        this.beacon.position.set(0, 0.04, -32.281);
        this.landscape.add(this.beacon);
        this.beam = Art.searchlight(tide,accent);
        this.beam.position.copy(this.beacon.position);
        this.beam.position.y += this.beacon.userData.focalHeight;
        this.scene.add(this.beam);
      }
      this.gl.shadowMap.needsUpdate = true;
      Art.seasonal.install(this);
      Art.carillon.install(this);
      Art.tidewheel.install(this);
      const previousPeople = this.people;
      if (this.traffic) release(this.traffic);
      if (this.machines) release(this.machines);
      this.traffic = this.game.s.civic.open ? Art.traffic.streets(this.game) : null;
      if (this.traffic) this.landscape.add(this.traffic);
      this.machines = new T.Group();
      this.scene.add(this.machines);
      this.people = Art.residents(this.game, previousPeople);
      if (previousPeople) release(previousPeople);
      this.scene.add(this.people);
      Art.lockspan.install(this);
      this.stampCrowd();
      Art.posthouse.install(this);
      Art.tributes.install(this);
      FrostFlagstaffArt.install(this);
      if (this.chimneys) release(this.chimneys);
      this.chimneys = new T.Group();
      this.scene.add(this.chimneys);
      if (this.houses) release(this.houses);
      if (this.trees) release(this.trees);
      this.trees = Art.grove(this.game.s.buildings, this.seasonal?.quarter);
      this.landscape.add(this.trees);

      this.houses = new T.Group();
      this.landscape.add(this.houses);
      for (const b of this.game.s.buildings) {
        const g = Art.house(Art.seasonal.plan(this, b), { companyState: this.game.s });
        g.userData.site = b.site;
        this.houses.add(g);
        Art.automata.mount(this, g, b);
        const turns = g.userData.turns;
        if (turns && FrostCivic.status(b)) {
          const hub = new T.Group();
          hub.position.copy(g.position);
          hub.rotation.copy(g.rotation);
          hub.userData.speed = b.type === 8 ? 0.491 : 1.532;
          hub.userData.site = b.site;
          hub.add(turns);
          this.machines.add(hub);
        }
        if (g.userData.flue && FrostCivic.status(b)) {
          const plume = FrostFX.smoke(g.localToWorld(g.userData.flue.clone()));
          plume.userData.site = b.site;
          this.chimneys.add(plume);
        }
      }
      this.people.userData.paving = Art.residents.paving(this.cityTerrain, this.traffic, this.houses);
      if (this.stroll) this.stroll.inspect = null;
      this.workshops();
      if (this.south) Art.survey.light(this.south, this.mood);
      else this.cityLight(this.mood);
    }
    adjustLens(magnification, dx = 0, dy = 0) {
      const lens = this.lens;
      lens.mag = Frost.clamp(magnification, 1, 3);
      const bound = 0.5 - 0.5 / lens.mag;
      lens.x = Frost.clamp(lens.x + dx, -bound, bound);
      lens.y = Frost.clamp(lens.y + dy, -bound, bound);
      this.cameraStep(1);
    }
    zoomAt(amount, x = 0.5, y = 0.5) {
      const scale = this.lens.mag,
        next = Frost.clamp(scale + amount, 1, 3);
      const offset = 1 / scale - 1 / next;
      this.adjustLens(next, (x - 0.5) * offset, (y - 0.5) * offset);
    }
    cityLight(index) {
      this.mood = index;
      const [hemi, base, ambient, sun, key, x, y, z, rim, fill, fog, lamps] = [
        [0xa1b6d3, 0x856045, 1.12, 0xffd0a0, 1.79, -12, 11, 7, 0x7b9cc1, 1.47, 0x625f60, 0.882],
        [0xb8d2ed, 0xc4ab8a, 1.59, 0xffeac8, 2.73, 12, 16, 5, 0xa4c4e2, 1.13, 0xaabcc6, 0.21],
        [0x7485aa, 0x684d46, 0.75, 0x7399d4, 0.96, -12, 13, -8, 0x688bc3, 1.09, 0x203047, 1.159],
      ][index];
      this.sky.color.set(hemi);
      this.sky.groundColor.set(base);
      this.sky.intensity = ambient;
      this.sun.color.set(sun);
      this.sun.intensity = key;
      this.sun.position.set(x, y, z);
      this.rim.color.set(rim);
      this.rim.intensity = fill;
      this.scene.fog.color.set(fog);
      this.lampScale = lamps;
      this.water?.streetGlow?.(this.portLights?.userData.color, lamps);
      Art.spill.opacity = [0.32, 0.04, 0.57][index];
      for (const l of this.lamps) l.intensity = l.userData.strength * lamps;
      this.landscape.traverse((o) => {
        if (!o.isSprite || !o.userData.isLamp) return;
        o.material.opacity = 0.89 * lamps;
      });
      this.gl.shadowMap.needsUpdate = true;
    }
    // An orthographic reflection is independent of pan and magnification.
    // Only rebuild for a new viewing direction, light rig or city layout.
    reflectHarbor() {
      if (!this.water) return;
      const district = this.south;
      const key = [
        this.quality,
        this.mood,
        this.build,
        this.vantage,
        this.planSignature,
        district?.reflection,
      ].join("/");
      if (this.water.key === key) return;
      const { sea, reflection } = this.water;
      const width = this.quality === "fast" ? 512 : this.quality === "fine" ? 1536 : 960;
      if (!this.mirror) this.mirror = new T.WebGLRenderTarget(width, width * 0.75);
      else this.mirror.setSize(width, width * 0.75);
      const origin = district ? 64.78 : 0;
      const span = district ? 58 : 44;
      const mirror = new T.OrthographicCamera(-span, span, span * 0.75, -span * 0.75, 0.1, 183);
      const direction = (district?.camera ?? this.camera).getWorldDirection(new T.Vector3());
      const surface = sea.geometry.attributes.position.getY(0);
      mirror.position.copy(direction).multiplyScalar(-78);
      mirror.position.y = surface - mirror.position.y;
      mirror.position.z += origin;
      mirror.lookAt(0, surface, origin);
      reflection.perspectiveSea.value = district ? -1 : 0;
      reflection.embankment.value = district ? 1 : 0;
      mirror.updateMatrixWorld();
      reflection.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      reflection.lampLight.value = this.lampScale;
      const { scene, gl, landscape } = this;
      const previous = gl.getRenderTarget(),
        sky = scene.background,
        visible = landscape.visible;
      const { near, far } = scene.fog,
        { autoUpdate, needsUpdate } = gl.shadowMap;
      const hidden = scene.children.filter((o) => o !== landscape && !o.isLight && o.visible);
      try {
        scene.background = null;
        scene.fog.near = 112;
        scene.fog.far = 148;
        landscape.visible = true;
        sea.visible = false;
        for (const o of hidden) o.visible = false;
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = false;
        gl.setRenderTarget(this.mirror);
        gl.render(scene, mirror);
        reflection.reflected.value = this.mirror.texture;
        this.water.key = key;
      } finally {
        gl.setRenderTarget(previous);
        for (const o of hidden) o.visible = true;
        gl.shadowMap.autoUpdate = autoUpdate;
        gl.shadowMap.needsUpdate = needsUpdate;
        scene.background = sky;
        scene.fog.near = near;
        scene.fog.far = far;
        sea.visible = true;
        landscape.visible = visible;
      }
    }
    // Export the actual city and current crop from the WebGL scene. A temporary
    // target also gives the software path a full-resolution, depth-tested view.
    photograph(plate = false) {
      if (!this.frozen && (!this.build || (!this.vantage && !this.stroll && !this.south)))
        throw Error("No photo view selected");
      if (this.frozen) FrostStill.draw(this);
      else if (this.south) this.reflectHarbor();
      else if (this.stroll) Art.reflectChannel(this, true);
      else {
        this.cameraStep(1);
        this.reflectHarbor();
      }
      const ratio = Math.min(
        Math.min(plate ? 1280 : 3840, this.gl.capabilities.maxTextureSize) / Math.max(this.w, this.h),
        Math.sqrt(8294400 / (this.w * this.h)),
      );
      const w = Math.max(1, Math.floor(this.w * ratio)),
        h = Math.max(1, Math.floor(this.h * ratio));
      const sky = this.scene.background,
        visible = this.landscape.visible;
      const target = new T.WebGLRenderTarget(w, h, {
        colorSpace: T.SRGBColorSpace,
        samples:
          !Art.lighting.enabled(this) && (this.quality === "fine" || (this.frozen && !this.software))
            ? Math.min(4, this.gl.capabilities.maxSamples)
            : 0,
      });
      const current = this.gl.getRenderTarget();
      const data = new Uint8Array(w * h * 4);
      try {
        this.scene.background = this.scene.fog.color;
        this.landscape.visible = true;
        this.gl.shadowMap.needsUpdate = true;
        this.gl.setRenderTarget(target);
        if (this.frozen) FrostStill.render(this);
        else Art.lighting.render(this, this.scene, this.south?.camera ?? this.stroll?.camera ?? this.camera);
        this.gl.readRenderTargetPixels(target, 0, 0, w, h, data);
      } finally {
        this.gl.setRenderTarget(current);
        target.dispose();
        this.landscape.visible = visible;
        this.scene.background = sky;
      }
      // WebGL readback starts at the lower left. PNG scanlines begin at the top.
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const stride = w * 4;
      const line = new Uint8Array(stride);
      for (let y = 0; y < Math.floor(h / 2); y++) {
        const start = y * stride,
          end = (h - 1 - y) * stride;
        line.set(data.subarray(start, start + stride));
        data.copyWithin(start, end, end + stride);
        data.set(line, end);
      }
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
      const pixels = new ImageData(new Uint8ClampedArray(data.buffer), w, h);
      canvas.getContext("2d", { alpha: false }).putImageData(pixels, 0, 0);
      if (plate) return canvas;
      return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error("PNG export failed")))),
      );
    }
    clearStudio() {
      if (this.inspection) {
        this.inspection.detach();
        this.inspection.onDispose?.();
        this.inspection.releaseShadow?.();
        release(this.inspection.scene);
        this.inspection = null;
      }
    }
    // Render the world meshes for the codex and the construction menu. Only
    // keep the 2D impressions, never a second army of WebGL objects.
    miniature(canvas) {
      const boss = canvas.dataset.boss !== undefined;
      const id = Number(boss ? canvas.dataset.boss : canvas.dataset.plan);
      this.portraits ??= new Map();
      const plan = boss
        ? null
        : this.game.s.buildings.find((b) => b.site === Number(canvas.dataset.site)) || {
            site: 0,
            type: id,
            style: 0,
            skin: Frost.plans[id].roof,
            level: 1,
            turn: 0,
          };
      const creature = canvas.dataset.creature === "yes";
      const hollow = canvas.dataset.hollow === "yes";
      const guard = canvas.dataset.guard;
      const key = guard
        ? guard + id
        : hollow
          ? "resident" + id
          : creature
            ? "wild" + id
            : boss
              ? "guardian" + id
              : JSON.stringify(plan);
      if (this.portraits.has(key)) {
        canvas.getContext("2d").drawImage(this.portraits.get(key), 0, 0, canvas.width, canvas.height);
        return;
      }
      const dragon = boss && !hollow && id === 3;
      const keeper = boss && !hollow && id === 4,
        crab = boss && !hollow && id === FrostBastion.zone;
      const model =
        guard === "snail"
          ? Art.carapace(1, true)
          : guard === "crab"
            ? Art.carapace(0, true)
            : guard
              ? Art.warrior(guard === "mage" ? 1 : 0, id, [], true)
              : hollow
                ? Art.hollow(id, true)
                : crab
                  ? Art.carapace(2, true)
                  : creature
                    ? Art.creature(id + 1, true)
                    : keeper
                      ? Art.keeper(true)
                      : dragon
                        ? Art.drake(true)
                        : boss
                          ? Art.warrior(2, id, [], true)
                          : Art.house(plan, { companyState: this.game?.s });
      if (boss)
        model.userData.pose(
          {
            x: 0,
            z: 0,
            hp: 1,
            max: 1,
            buckler: guard === "shield" ? FrostBulwark.create(id, true) : null,
            angle: guard
              ? -0.394
              : hollow
                ? [0.53, -0.26, 0.66, -0.392, 0.43, -0.074][id]
                : creature
                  ? id === 2
                    ? -0.117
                    : -0.612
                  : id === 0
                    ? -0.05
                    : -0.18,
            walk: 0,
            swing: 0,
            stun: 0,
            flash: 0,
            dash: 0,
          },
          0.7,
        );
      model.position.set(0, 0, 0);
      const rim = boss ? [0x70ffaa, 0xff8a40, 0x7cdeff, 0x76f8eb, 0xb88aff, 0xffb278][id] : 0x82cfff;
      const scene = this.studioScene(canvas, model, rim);
      try {
        const box = new T.Box3();
        model.updateMatrixWorld(true);
        model.traverse((o) => {
          if (o.isMesh && o.castShadow) box.expandByObject(o, true);
        });
        const scale = keeper ? 1.33 : dragon ? 1.73 : boss ? 1.13 : 1.46;
        const h =
            crab || creature || hollow
              ? Math.max(
                  (box.max.y - box.min.y) * 0.625,
                  ((box.max.x - box.min.x) * 0.562 * canvas.height) / canvas.width,
                )
              : (box.max.y - box.min.y) * scale * 0.5,
          w = (h * canvas.width) / canvas.height;
        const center = (box.min.y + box.max.y) * 0.495;
        const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 64);
        const midX = hollow ? (box.min.x + box.max.x) * 0.5 : 0;
        cam.position.set(dragon ? 5 : midX, center + (dragon ? 7 : boss ? 2.78 : 8), 16);
        cam.lookAt(midX, center, 0);
        this.studio.render(scene, cam);
        canvas.getContext("2d").drawImage(this.studio.domElement, 0, 0);
        // A detached copy holds no event handlers or parent dialog.
        const impression = canvas.cloneNode(false);
        impression.getContext("2d").drawImage(canvas, 0, 0);
        if (this.portraits.size >= 32) this.portraits.delete(this.portraits.keys().next().value);
        this.portraits.set(key, impression);
      } finally {
        release(scene);
      }
    }
    studioScene(canvas, subject, rimColor = 0x82cfff) {
      if (!this.studio) this.studio = new T.WebGLRenderer({ antialias: true, alpha: true });
      if (this.studio.domElement.width !== canvas.width || this.studio.domElement.height !== canvas.height)
        this.studio.setSize(canvas.width, canvas.height, false);
      const scene = new T.Scene();
      const sun = new T.DirectionalLight(0xffdfa9, 2.63);
      const rim = new T.DirectionalLight(rimColor, 3.45);
      sun.position.set(-3, 6, 5);
      rim.position.set(2, 4, -5);
      scene.add(subject, sun, rim, new T.HemisphereLight(0xd6e4ff, 0x6e5154, 1.52));
      return scene;
    }
    preview(canvas, blueprint, equip = this.game.s.equip, tide = this.game.s.tide, angle, crop) {
      this.clearStudio();
      if (equip === this.game.s.equip && (!blueprint || blueprint.carrier || Number.isInteger(blueprint.part))) equip = FrostLivery.wear(this.game.s);
      const regalia = tide?.badges === undefined ? this.game.s.bastion : tide;
      const foe = blueprint?.foe;
      const fitting = Number.isInteger(blueprint?.part);
      const figure = !blueprint || fitting || blueprint.carrier !== undefined,
        dragon = blueprint === "dragon",
        keeper = blueprint === "keeper",
        beacon = blueprint === "tower";
      const pole = figure && !fitting && FrostArsenal.profile(equip[0]).skin === FrostTechniques.pole;
      const pair = figure && !fitting && FrostArsenal.profile(equip[0]).skin === FrostTechniques.pair;
      const displayedPole = pole && canvas.id === "mannequin" && !blueprint?.portrait;
      const trinket = blueprint?.trinket;
      const mechanism = blueprint?.gearwork;
      const ornament = blueprint?.ornament;
      const badge = blueprint?.raidBadge;
      const medal = !!badge || !!ornament || !!trinket || !!mechanism || blueprint?.sigil !== undefined;
      const vessel = blueprint?.ship > 0;
      const pet = foe?.creature,
        wagon = Number.isInteger(blueprint?.relief),
        turret = wagon || Number.isInteger(blueprint?.battery);
      const deep = foe?.deep,
        resident = foe?.hollow;
      const folio = foe?.folio;
      const subject = foe?.gale ? FrostGaleUI.model(foe,this) :
        badge ? Art.raidBadge.model(badge) : foe?.plunder===2 ? Art.siegeRam.create(foe.level,true) :
        foe?.plunder!=null ? Art.blackguard.create(foe.plunder,true) :
        wagon ? Art.relief.build(blueprint.relief,true) : foe?.abbey != null ? Art.penitent.create(foe.abbey, true) :
        folio ? Art.tactics.create(folio) : mechanism ? FrostFX.gadgets.study(mechanism) : foe?.whale
        ? Art.skywhale.study()
        : blueprint?.arrowBench
          ? Art.arrowBench(blueprint.arrowBench)
          : resident != null
            ? Art.hollow(resident, true, foe.elite)
            : deep != null
              ? deep < 2
                ? Art.reefHunter(deep, true, foe.port)
                : deep === 4
                  ? Art.bellTrio(deep, true, foe.port)
                  : Art.leviathan(deep, true, foe.port)
              : blueprint?.livery
                ? FrostFX.companions.actor(blueprint.livery, true)
                : turret
                  ? blueprint.post ? Art.parapet.preview(blueprint.post)
                  : blueprint.proof
                    ? Art.proving(blueprint.proof)
                    : Art.battery(blueprint.battery, blueprint.tier, blueprint.load)
                  : foe?.carapace
                    ? Art.carapace(foe.kind, true)
                    : pet
                      ? Art.creature(pet, true)
                      : foe
                        ? Art.warrior(foe.kind, foe.zone, [], true, null, foe)
                        : vessel
                          ? Art.flagship(blueprint.ship, blueprint.flag, blueprint.crest, true, {...Art.crosswind?.colors(this.game.s),proa:blueprint.proa??this.game.s.pilot.proa})
                          : keeper
                            ? Art.keeper(true)
                            : medal
                              ? ornament
                                ? Art.mirrors.study(ornament)
                                : trinket
                                  ? Art.trinket.model(trinket)
                                  : Art.signet(blueprint.sigil)
                              : dragon
                                ? Art.drake(true)
                                : beacon
                                  ? Art.beacon(tide, true, Art.lampwork.tint(this.game.s))
                                  : figure
                                    ? Art.warrior(-1, -1, equip, true, tide, {
                                        ...blueprint,
                                        raidBadge: Art.raidBadge?.worn(this.game.s),
                                        likeness: tide?.previewFace ?? FrostLikeness.read(this.game.s),
                                        ornament: tide?.previewMantle ?? this.game.s.prism?.mantle,
                                        regalia,
                                        talisman: FrostTalismans.outfit(this.game.s, tide?.talisman),
                                        gadget: blueprint?.carrier === undefined ? FrostGadgets.equipped(this.game.s) : blueprint.carrier,
                                      })
                                    : Art.house(blueprint, { companyState: this.game?.s });
      if (keeper) subject.userData.pose({ hp: 1, max: 1 }, 0.63);
      if (dragon) subject.userData.pose({ hp: 1, max: 1 }, 0.89);
      if ((figure && !fitting) || foe)
        subject.userData.pose({
          x: 0, z: 0, angle: 0, walk: 0, swing: 0, stun: 0, flash: 0, dash: 0,
          displayPole: displayedPole ? 1 : 0,
        }, 0.76);
      subject.position.set(0, 0, 0);
      if (ornament || badge) subject.position.y = 1.546;
      if (mechanism) {
        subject.position.y = 1.546;
        subject.scale.setScalar(2.149);
      }
      if (trinket) {
        subject.scale.setScalar(9.31);
        subject.position.y = 1.542;
        subject.userData.pose(null, 0.76);
      }
      // Equipment pages use different panel proportions. A canvas' default
      // 300×150 or its last full-screen size must never become the camera
      // aspect for a portrait slot. Measure before fitting the weapon racks.
      const mannequin = canvas.id === "mannequin";
      const dimensions = [canvas.width, canvas.height];
      // An item comparison can replace the model without leaving the loupe.
      // Its first render must already have the full-size camera and lighting.
      let expanded = !!canvas.closest?.("#window.inspecting");
      const resolution = () => {
        let [w, h] = dimensions;
        if (mannequin || canvas.id === "raidModel" || expanded) {
          const box = canvas.getBoundingClientRect();
          if (box.width > 1 && box.height > 1) {
            // Match the CSS aspect even at fractional desktop scaling. Supersample
            // small projections for fine buckles but bound MSAA memory on 4K.
            const aspect = box.width / box.height;
            const dpi = Math.min(2.5, Math.max(devicePixelRatio, this.quality === "fine" ? 2 : 1.65));
            h = Math.max(h, box.height * dpi);
            h = Math.round(Math.min(h, 3072, 4096 / aspect, Math.sqrt(2621440 / aspect)));
            w = Math.max(1, Math.round(h * aspect));
          }
        }
        if (canvas.width === w && canvas.height === h) return false;
        canvas.width = w;
        canvas.height = h;
        return true;
      };
      resolution();
      const scene = this.studioScene(
        canvas,
        subject,
        badge ? [0, 0xcf8b59, 0x8bbaeb, 0xffb461][badge] : ornament ? Art.mirrors.rim[ornament] : mechanism ? FrostFX.gadgets.tints[mechanism.id] : trinket ? Art.trinket.tint[trinket.id] : medal ? Frost.zones[blueprint.sigil].color : 0x82cfff,
      );
      const frame = new T.Box3();
      subject.updateMatrixWorld(true);
      subject.traverse((o) => {
        if (o.isMesh && o.castShadow) frame.expandByObject(o, true);
      });
      const radius = foe?.gale ? 2.76 : foe?.plunder!=null ? [1.38,1.21,2.1][foe.kind] : folio ? folio.radius :
        resident != null
          ? [1.68, 1.426, 1.79, 2.528, 3.637, 2.724][resident]
          : deep != null
            ? [1.836, 1.664, 2.903, 2.938, 6.638][deep]
            : turret
              ? 1.61
              : foe?.carapace
                ? [1.68, 1.488, 3.889][foe.kind]
                : pet
                  ? [1.88, 1.986, 1.813][pet - 1]
                  : foe
                    ? foe.kind === 2
                      ? 2.113
                      : 1.213
                    : vessel
                      ? 4.46
                      : keeper
                        ? 2.46
                        : medal
                          ? 1.08
                          : dragon
                            ? 3.13
                            : figure
                              ? 1.248
                              : 4.07;
      const pedestal = Art.dais.pedestal(wagon ? 2.1 : radius);
      if (vessel) pedestal.position.y = -1.021;
      const pier = turret && subject.userData.lens;
      if (pier || fitting || medal) pedestal.visible = false;
      scene.add(pedestal);
      const face = blueprint?.portrait && Art.likeness.frame(subject.userData.appearance);
      if (face) {
        pedestal.visible = false;
        Art.likeness.light(scene);
      }
      const switchLight = mannequin && Art.dais.lights(scene);
      const releaseShadow = mannequin && figure && !fitting
        ? Art.dais.cast(this.studio, scene, this.quality)
        : undefined;
      const center = foe?.gale ? 1.35 : folio ? folio.center : face ? face.center :
        resident != null
          ? [1.243, 1.337, 0.839, 1.904, 2.174, 2.363][resident]
          : deep != null
            ? [0.866, 1.356, 1.869, 1.427, 3.148][deep]
            : turret
              ? frame.max.y * 0.432
              : foe
                ? frame.max.y * 0.496
                : vessel
                  ? frame.max.y * 0.441
                  : keeper
                    ? 3.15
                    : medal
                      ? 1.546
                      : dragon
                        ? 2.766
                        : beacon
                          ? frame.max.y * 0.462
                          : figure
                            ? pole && !displayedPole
                              ? 1.579
                              : 1.336
                            : frame.max.y * 0.35;
      const height = foe?.gale ? Math.max(4.32,7.08*canvas.height/canvas.width) : badge ? 1.82 * Math.max(1, canvas.height/canvas.width) : foe?.plunder!=null ? Math.max([3.45,2.91,3.98][foe.kind], [2.02,1.93,3.54][foe.kind]*canvas.height/canvas.width) : folio ? folio.height : face ? face.height :
        resident != null
          ? [3.414, 3.41, 3.666, 5.413, 7.285, 7.47][resident]
          : deep != null
            ? [4.351, 4.186, 8.247, 8.187, 17.851][deep]
            : turret
              ? Math.max(3.996, frame.max.y + 1.24)
              : pet
                ? [3.718, 3.775, 4.911][pet - 1]
                : foe
                  ? Math.max(
                      frame.max.y * 1.251,
                      ((frame.max.x - frame.min.x) * 1.162 * canvas.height) / canvas.width,
                    )
                  : vessel
                    ? Math.max(
                        frame.max.y + 2.88,
                        ((blueprint.ship * 1.2 + 8.81) * canvas.height) / canvas.width,
                      )
                    : keeper
                      ? 9.077
                      : medal
                        ? 3.476 * (ornament ? Math.max(1, canvas.height / canvas.width) : 1)
                        : dragon
                          ? 8.43
                          : beacon
                            ? frame.max.y + 2.494
                            : figure
                              ? pole && !displayedPole
                                ? 4.133
                                : regalia.badges & 32 && !fitting && canvas.id === "mannequin"
                                  ? 3.96
                                  : 3.488
                              : Math.max(9.45, frame.max.y + 3.28);
      const h = height / 2,
        w = (h * canvas.width) / canvas.height;
      const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 64);
      cam.position.set(
        0,
        center +
          (vessel
            ? 4.88
            : keeper
              ? 3.91
              : medal
                ? 2.68
                : dragon
                  ? 6.79
                  : beacon
                    ? 4.714
                    : figure || foe
                      ? 3
                      : 8.45),
        figure ? 12 : 16,
      );
      if (foe?.gale) cam.position.y = center + 6.13;
      else if (face) cam.position.y = center + 0.46;
      else if (wagon) cam.position.y = center + 6.25;
      else if (blueprint?.post) cam.position.y = center + 2.43;
      cam.lookAt(0, center, 0);
      const rack = figure && !face && (canvas.id === "mannequin" || !!blueprint?.carrier || tide?.previewMantle != null) && !blueprint?.arrowBench
        ? FrostArmory.turntable(canvas, subject, cam, center, h, FrostArsenal.profile(equip[0]).skin)
        : null;
      if (rack && tide?.previewMantle != null) {
        const detail = Art.mirrors.crop(subject, center, cam);
        angle ??= detail.angle;
        crop ??= detail;
      }
      const initial = folio ? folio.angle :
        resident != null
          ? [0.521, -0.357, 0.778, -0.415, 0.447, -0.114][resident]
          : deep != null
            ? [0.56, -0.304, -0.509, 0.518, 0.061][deep]
            : blueprint?.post?.role === 2 ? -0.127
            : turret
              ? -0.599
              : foe?.carapace
                ? [0.282, -0.668, -0.289][foe.kind]
                : pet
                  ? [0.754, 0.398, -0.124][pet - 1]
                  : fitting
                    ? blueprint.underside
                      ? -0.312
                      : [
                          0.224, -0.424, -0.519, -0.764, -0.441, 1.037, 0.602, -0.37, -0.264, -0.337, -0.253,
                          -0.277,
                        ][blueprint.part]
                    : foe?.plunder!=null ? [-.34,.41,-.68][foe.kind]
                    : foe
                      ? -0.271
                      : vessel
                        ? -1.29
                        : keeper
                          ? -0.12
                          : medal
                            ? -0.228
                            : dragon
                              ? -0.618
                              : beacon
                                ? -0.461
                                : figure
                                  ? pole
                                    ? 0.13
                                    : pair
                                      ? -0.056
                                      : -0.36
                                  : subject.rotation.y;
      const lens = canvas.parentElement.querySelector(".studio-tools");
      const readout = lens.querySelector("output");
      let zoom = 1,
        offset = 0,
        dragging = null;
      const maxZoom = figure || pier || foe?.gale || foe?.whale || foe?.abbey != null || foe?.plunder != null || folio ? 5 : 2.5;
      if ((rack || face) && Number.isFinite(crop?.zoom) && Number.isFinite(crop.offset)) {
        zoom = Frost.clamp(crop.zoom, 1, maxZoom);
        offset = crop.offset;
      }
      // During a fall the centre of mass travels several feet from
      // the upright pivot. Frame the whole rig (wings included) on a
      // turntable, so that rotating the collapsed pose keeps it centred.
      const landing = { x: 0, z: 0, span: 0 };
      const studyPose = (unit, t) => {
        if (trinket)
          subject.userData.pose(
            unit,
            0.76 + (unit.sample || 0) * 7.6,
            Math.sin(Math.PI * (unit.sample || 0)) ** 2,
          );
        else subject.userData.pose(unit, t);
        if (resident == null) return;
        const k = T.MathUtils.smoothstep(unit.fall || 0, 0.092, 0.602);
        const points = subject.userData.hitSurface.geom.attributes.position;
        landing.x = landing.z = landing.span = 0;
        if (k) {
          frame.setFromBufferAttribute(points);
          const px = (frame.max.x + frame.min.x) * 0.5;
          const pz = (frame.max.z + frame.min.z) * 0.5;
          const size = subject.scale.x;
          landing.x = k * size * px;
          landing.z = k * size * pz;
          let wide = 0;
          for (let i = 0; i < points.count; i++) {
            const x = points.getX(i) - px,
              z = points.getZ(i) - pz;
            wide = Math.max(wide, x * x + z * z);
          }
          landing.span = Math.sqrt(wide) * size * 1.133 * k;
        }
        const wide = Math.max(1, landing.span / radius);
        pedestal.scale.set(wide, 1, wide);
        const eye = center * (1 - 0.74 * k);
        cam.position.set(0, eye + 3 + 8.71 * k, 16);
        cam.lookAt(0, eye, 0);
      };
      // The inspection pins are projected from the metal pieces after the
      // turntable matrices have settled. No screen-space offsets on the rig.
      const gauges = [];
      if (blueprint?.weighing) {
        subject.traverse((node) => {
          for (const origin of node.userData.ballast || []) gauges.push({ node, origin });
        });
      }
      // Convert a short mouse click to the shield grip's coordinates.
      // The pellet always travels normal to the board. Camera rotation,
      // enlargement and vertical panning only affect how a point is picked.
      const grip = blueprint?.probe && subject.userData.grip;
      const pickRim = (x, y) => {
        const rect = canvas.getBoundingClientRect();
        const nx = (2 * (x - rect.left)) / rect.width - 1,
          ny = 1 - (2 * (y - rect.top)) / rect.height;
        const at = (z) => grip.worldToLocal(new T.Vector3(nx, ny, z).unproject(cam));
        const a = at(-1),
          d = at(1).sub(a).normalize();
        // At an edge-on angle the grip projection becomes singular.
        if (Math.abs(d.z) < 0.12) return;
        const point = a.addScaledVector(d, (0.105 - a.z) / d.z);
        if (Math.abs(point.x) > 1.3 || Math.abs(point.y) > 1.3) return;
        blueprint.probe = blueprint.aim(point.x, point.y);
      };
      const markRim = (ctx) => {
        if (!grip) return;
        const sample = blueprint.probe;
        const aim = grip.localToWorld(new T.Vector3().fromArray(sample.point)).project(cam);
        const x = ((1 + aim.x) * canvas.width) / 2,
          y = ((1 - aim.y) * canvas.height) / 2;
        const scale = Math.min(canvas.width / 380, canvas.height / 440);
        const color = sample.hit ? (sample.hit.edging ? "#ffdf8f" : "#9cfff2") : "#ff906a";
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.shadowBlur = 6 * scale;
        ctx.shadowColor = "#07090c";
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.45;
        ctx.fillStyle = sample.hit ? "#ffda701a" : "#e745222f";
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, tau);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          ctx.moveTo(0, -8);
          ctx.lineTo(0, -19);
          ctx.rotate(pi / 2);
        }
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 2.75, 0, tau);
        ctx.fill();
        ctx.restore();
      };
      const markWeights = (ctx) => {
        if (!gauges.length) return;
        ctx.save();
        const point = new T.Vector3(),
          w = canvas.width,
          h = canvas.height;
        const px = Math.min(h / 480, w / 400);
        const r = px * 18;
        ctx.shadowColor = "#07121c";
        ctx.shadowBlur = 4 * px;
        ctx.strokeStyle = "#ffe3a0";
        ctx.fillStyle = "#ffd68c";
        ctx.lineWidth = 1.26 * px;
        for (const { node, origin } of gauges) {
          point.fromArray(origin).applyMatrix4(node.matrixWorld).project(cam);
          const x = ((1 + point.x) * w) / 2,
            y = ((1 - point.y) * h) / 2;
          if (x < r || x > w - r || y < r || y > h - r) continue;
          // Short open brackets leave the ingot and its edge unobscured.
          for (let i = 0; i < 4; i++) {
            const start = (i * 0.5 + 0.108) * Math.PI;
            ctx.beginPath();
            ctx.arc(x, y, r, start, start + 0.284 * Math.PI);
            ctx.stroke();
          }
          const d = (gauges.length === 1 ? x < w / 2 : x > w / 2) ? 1 : -1;
          const p = y < h * 0.47 ? 1 : -1;
          const end = x + 3.24 * r * d;
          if (Math.abs(end - w / 2) > w * 0.34) continue;
          ctx.beginPath();
          ctx.moveTo(x + 0.78 * r * d, y + 0.78 * r * p);
          ctx.lineTo(x + 1.546 * r * d, y + 1.546 * r * p);
          ctx.lineTo(end, y + 1.546 * r * p);
          ctx.stroke();
          ctx.save();
          ctx.translate(end, y + 1.546 * r * p);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-px * 2.5, -px * 2.5, px * 5, px * 5);
          ctx.restore();
        }
        ctx.restore();
      };
      let exhibit = 0, clearSides;
      const paint = (angle) => {
        subject.rotation.y = angle;
        if (resident != null) {
          const c = Math.cos(angle),
            s = Math.sin(angle);
          subject.position.x = -landing.x * c - landing.z * s;
          subject.position.z = landing.x * s - landing.z * c;
        }
        if (pier) {
          const c = Math.cos(angle),
            s = Math.sin(angle);
          subject.position.set(-pier.x * c - pier.z * s, center - pier.y, pier.x * s - pier.z * c);
        }
        // Keep camera pitch fixed. Translate the cropped view in the camera
        // plane so the player can inspect the helmet or the base of a tower.
        const study = folio
          ? Art.tactics.frame(subject, angle, canvas.width / canvas.height)
          : rack && exhibit
            ? rack.motion(angle, expanded, exhibit, !!clearSides, this.inspection?.trial?.wide)
            : null;
        const radius = study ? study.r : rack ? rack.radius(angle, expanded) : pier
          ? pier.radius * Math.max(1, canvas.height / canvas.width)
          : turret || pet || foe?.carapace || foe?.whale || deep != null || resident != null
            ? Math.max(
                h,
                landing.span * 0.862,
                (Math.max(h * 0.941, landing.span * 1.08) * canvas.height) / canvas.width,
              )
            : dragon
              ? Math.max(h, (6.97 * canvas.height) / canvas.width)
              : h;
        const limit = radius * (1 - 1 / zoom);
        offset = Frost.clamp(offset, -limit, limit);
        const span = (radius * canvas.width) / canvas.height;
        Object.assign(cam, {
          left: (study?.pan ?? 0) - span / zoom,
          right: (study?.pan ?? 0) + span / zoom,
          top: (study?.lift ?? 0) + radius / zoom + offset,
          bottom: (study?.lift ?? 0) - radius / zoom + offset,
        });
        cam.updateProjectionMatrix();
        if (live) {
          this.motion.render(scene, cam);
          return;
        }
        this.studio.render(scene, cam);
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(this.studio.domElement, 0, 0);
        markWeights(ctx);
        markRim(ctx);
      };
      const scaleLabel = () => {
        readout.textContent = Math.round(zoom * 100) + "%";
        lens.querySelector('[data-act="detail:-1"]').disabled = zoom === 1;
        lens.querySelector('[data-act="detail:1"]').disabled = zoom === maxZoom;
      };
      const magnify = (step) => {
        zoom = step ? Frost.clamp(zoom + step * 0.25, 1, maxZoom) : 1;
        if (!step) offset = 0;
        scaleLabel();
        paint(subject.rotation.y);
      };
      // A direct WebGL layer during drags keeps the expensive GPU → CPU
      // copy off the input path. Keep the 2D canvas for layout and hit testing.
      // At rest, repaint the final angle once at full resolution.
      let live = false,
        scheduled = 0;
      let animation = 0;
      const detach = () => {
        clearSides?.(0);
        clearSides = null;
        cancelAnimationFrame(animation);
        animation = 0;
        cancelAnimationFrame(scheduled);
        scheduled = 0;
        if (!live) return;
        live = false;
        this.motion.domElement.remove();
        canvas.style.opacity = "";
      };
      const fitLayer = () => {
        const layer = this.motion.domElement;
        layer.setAttribute("aria-hidden", "true");
        const width = canvas.clientWidth,
          height = canvas.clientHeight;
        const pixels = this.software ? Math.min(height, this.quality === "fine" ? 534 : 392) : canvas.height;
        this.motion.setSize(Math.round((pixels * canvas.width) / canvas.height), Math.ceil(pixels), false);
        Object.assign(layer.style, {
          pointerEvents: "none",
          position: "absolute",
          margin: "0",
          left: canvas.offsetLeft + "px",
          top: canvas.offsetTop + "px",
          width: width + "px",
          height: height + "px",
          objectFit: "contain",
          maxWidth: "none",
          maxHeight: "none",
          background: getComputedStyle(canvas).background,
        });
      };
      const attach = () => {
        this.motion ??= this.software ? new T.WebGLRenderer({ alpha: true, antialias: false }) : this.studio;
        fitLayer();
        canvas.after(this.motion.domElement);
        canvas.style.opacity = "0";
        live = true;
      };
      const lamp = mannequin && canvas.parentElement.querySelector(".case-light");
      const illuminate = () => {
        const number = expanded ? (this.caseLight || 0) : 0;
        if (!lamp || !switchLight) return;
        switchLight(number);
        const name = Art.dais.names[number];
        canvas.parentElement.dataset.lamp = String(number);
        lamp.querySelector("span").textContent = name;
        lamp.title = "当前为" + name + "，按 L 切换照明";
        lamp.setAttribute("aria-label", lamp.title);
      };
      const fit = () => {
        const changed = resolution();
        if (rack && !expanded) rack.resize();
        if (changed) this.studio.setSize(canvas.width, canvas.height, false);
        if (live) fitLayer();
        return changed || rack || live;
      };
      this.inspection = {
        scene,
        releaseShadow,
        detach,
        angle: () => subject.rotation.y,
        turn: (d) => paint(subject.rotation.y + d),
        // The belt follows the real cloth mount. Fit the same span on a
        // polearm and a knife, then return the exact hand-panned crop.
        belt: (home) => {
          const socket = subject.userData.gadget?.socket;
          if (!rack || !socket || animation || dragging) return false;
          const angle = home?.angle ?? 2.55;
          if (home) {
            zoom = home.zoom;
            offset = home.offset;
          } else {
            subject.rotation.y = angle;
            const center = socket.getWorldPosition(new T.Vector3()).applyMatrix4(cam.matrixWorldInverse);
            zoom = Frost.clamp(rack.radius(angle, expanded) / 0.65, 1, maxZoom);
            offset = center.y;
          }
          scaleLabel();
          paint(angle);
          return true;
        },
        onRack: !!rack && mannequin,
        freeze: () => {
          if (!animation || !clearSides || dragging) return false;
          detach();
          this.studio.setSize(canvas.width, canvas.height, false);
          paint(subject.rotation.y);
          return true;
        },
        study: (sample) => {
          if (!subject.userData.pose || dragging) return;
          exhibit = 0;
          const angle = subject.rotation.y;
          detach();
          this.studio.setSize(canvas.width, canvas.height, false);
          studyPose({ ...sample, angle }, 0.76);
          paint(angle);
        },
        replay: (sample, duration = 1.42) => {
          if (!subject.userData.pose || dragging) return;
          detach();
          attach();
          let age = 0,
            previous = performance.now();
          const tick = (now) => {
            if (this.inspection?.scene !== scene) return;
            age += Math.max(0, Math.min(0.067, (now - previous) / 1000));
            previous = now;
            const target = Math.min(age / duration, 1),
              angle = subject.rotation.y;
            const frame = sample(target);
            exhibit = frame.exhibit || 0;
            if (rack && exhibit) {
              clearSides ??= rack.clearSides();
              clearSides(exhibit);
            }
            studyPose({ ...frame, angle }, 0.76 + age);
            if (target >= 1) {
              detach();
              this.studio.setSize(canvas.width, canvas.height, false);
              paint(angle);
            } else {
              paint(angle);
              animation = requestAnimationFrame(tick);
            }
          };
          animation = requestAnimationFrame(tick);
        },
        magnify,
        plate: lamp ? (transparent) => {
          if (!expanded || live || dragging || scheduled || animation) return;
          return Art.dais.plate(this.studio, scene, cam, pedestal, this.caseLight || 0, transparent);
        } : null,
        light: lamp ? () => {
          if (!expanded) return;
          this.caseLight = ((this.caseLight || 0) + 1) % Art.dais.names.length;
          illuminate();
          paint(subject.rotation.y);
        } : null,
        crop: () => ({ angle: subject.rotation.y, zoom, offset }),
        resize: () => {
          if (fit()) paint(subject.rotation.y);
        },
        enlarge: (active) => {
          expanded = active;
          illuminate();
          fit();
          magnify(0);
        },
      };
      canvas.onpointerdown = (e) => {
        // Keep the last live frame while dragging a strike. Revealing
        // the stale idle canvas here would flash the pre-swing pose.
        if (animation && clearSides) {
          cancelAnimationFrame(animation);
          animation = 0;
        } else if (animation) detach();
        dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, base: subject.rotation.y, origin: offset };
        canvas.setPointerCapture(e.pointerId);
      };
      canvas.onpointermove = (e) => {
        if (dragging?.id !== e.pointerId) return;
        const box = canvas.getBoundingClientRect();
        offset = dragging.origin + (height * (e.clientY - dragging.y)) / (zoom * box.height);
        subject.rotation.y = dragging.base + (tau * (e.clientX - dragging.x)) / (zoom * box.width);
        if (!scheduled)
          scheduled = requestAnimationFrame(() => {
            scheduled = 0;
            if (!dragging || this.inspection?.scene !== scene) return;
            if (!live) attach();
            paint(subject.rotation.y);
          });
      };
      canvas.onpointerup = (e) => {
        if (!grip || dragging?.id !== e.pointerId || e.button !== 0) return;
        if (Math.hypot(dragging.x - e.clientX, dragging.y - e.clientY) < 4) pickRim(e.clientX, e.clientY);
      };
      canvas.onlostpointercapture = (e) => {
        if (dragging?.id !== e.pointerId) return;
        dragging = null;
        if (this.inspection?.scene !== scene) return;
        detach();
        this.studio.setSize(canvas.width, canvas.height, false);
        paint(subject.rotation.y);
      };
      canvas.onwheel = (e) => {
        if ((!expanded && !foe && !figure && !pier && !ornament && !badge) || e.ctrlKey) return;
        e.preventDefault();
        magnify(-Math.sign(e.deltaY));
      };
      // In the loupe the canvas and the surrounding tool buttons share
      // keyboard control. A key consumed by the target must be applied once.
      const steer = (e) => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          this.inspection.turn(e.key === "ArrowLeft" ? -0.34 : 0.34);
        } else if (expanded || rack || ornament || badge) {
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            if (!expanded && zoom === 1) return;
            e.preventDefault();
            offset += (height * (e.key === "ArrowUp" ? 0.093 : -0.093)) / zoom;
            paint(subject.rotation.y);
          } else if (["+", "=", "-", "0"].includes(e.key)) {
            e.preventDefault();
            magnify(e.key === "0" ? 0 : e.key === "-" ? -1 : 1);
          }
        }
      };
      this.inspection.steer = canvas.onkeydown = steer;
      if (expanded) illuminate();
      if (rack) scaleLabel();
      paint(angle ?? (rack && !fitting ? rack.angle : initial));
    }
    // On portrait screens the lower screen edge can reach behind the camera.
    // Retreat along the view axis, preserving framing, ray picks and fog distance.
    pullBack(camera, amount) {
      if (amount <= 0) return;
      camera.position.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 2), amount);
      camera.far = 105 + amount * 2;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      this.scene.fog.near += amount;
      this.scene.fog.far += amount;
    }
    cameraStep(dt) {
      if (this.chase && this.game.range?.scout) {
        this.chase.sky.userData.advance(this.feedback === 0 ? 0 : this.t,0);
        return Art.soar.camera(this,this.game.range.scout,dt);
      }
      if (this.chase) return FrostPursuit.step(this, dt);
      const g = this.game,
        b = this.build,
        aspect = this.w / this.h;
      if (this.vantage && b) {
        // Fixed viewpoints share the city's geometry and current building data.
        // Keep the harbor in frame on both portrait and wide screens.
        const [x, y, z, dx, dy, dz, minH, minW] = [
          [0, 1.6, 0.82, 15.5, 25, 22, 29.6, 48.6],
          [-3.45, 1.92, -1.86, 10.8, 13.6, 22, 14.4, 22.6],
          [17.83, 1.19, 1.64, 24, 17, 15, 20.5, 33.2],
          [0, 1.77, 0, -9, 25, 32, 49.9, 73.8],
          [0, 4.01, -30.21, -13, 10, -22, 20.96, 30.18],
          [-10.63, 2.31, -26.25, 19.6, 12.7, -7.75, 10.12, 16.88],
          [22.31, 3.42, 3.12, -7.5, 5.27, 8.94, 6.84, 11.32],
          [0, 4.91, -10.67, -1.14, 1.81, 10.63, 6.18, 11.82],
        ][this.vantage - 1];
        const h = Math.max(minH, minW / aspect) / 2,
          w = h * aspect;
        const cam = this.camera;
        const { mag, x: u, y: v } = this.lens;
        Object.assign(cam, {
          left: -w / mag + 2 * w * u,
          right: w / mag + 2 * w * u,
          top: h / mag - 2 * h * v,
          bottom: -h / mag - 2 * h * v,
        });
        cam.updateProjectionMatrix();
        cam.position.set(x + dx, y + dy, z + dz);
        cam.lookAt(x, y, z);
        cam.updateMatrixWorld();
        this.scene.fog.near = this.vantage === 4 ? 52 : 35;
        this.scene.fog.far = this.vantage === 4 ? 98 : 73;
        this.pullBack(cam, h * 1.85 - 17);
        this.focus.x = 0;
        this.focus.z = 0;
        return;
      }
      const k = b ? 1 : 1 - Math.exp(-12 * dt);
      const castingLane = g.practice?.mode === 8;
      const angle = Art.vespers.view(g,b);
      const range = g.practice?.range;
      const duelist =
        (range ||
          g.practice?.sluice ||
          g.practice?.profile ||
          castingLane ||
          g.practice?.mode === 6 ||
          g.practice?.mode === 7) &&
        g.enemies[0];
      // The duel begins in profile. Give both blades headroom and pull
      // back smoothly if an evasion or knockback separates the fighters.
      if (duelist) {
        const dx = Math.abs(duelist.x - g.h.x),
          dz = Math.abs(duelist.z - g.h.z);
        const height = g.practice?.sluice
          ? Math.max(
              4.49,
              (g.practice.sluice.ram
                ? 10.17
                : g.practice.sluice.artillery
                  ? g.zone === 2
                    ? 10.7
                    : 9.24
                  : g.zone
                    ? 7.81
                    : 4.79) / g.s.zoom,
              Math.min(
                16.7,
                (dx * 1.453 +
                  (g.practice.sluice.ram
                    ? 8.419
                    : g.practice.sluice.artillery
                      ? g.zone === 2
                        ? 8.27
                        : 5.633
                      : g.zone
                        ? 7.65
                        : 4.106)) /
                  aspect,
              ),
              Math.min(16.7, dz * 1.205 + 3.641),
            )
          : Math.max(
              5.62,
              (g.practice?.profile ? 5.972 : 6.914) / g.s.zoom,
              castingLane ? 16.86 / aspect : range ? 19.7 / aspect : 0,
              Math.min(16.7, (dx * 1.571) / aspect + 3.2),
              Math.min(16.7, dz * 1.057 + 4.8),
            );
        this.duelFrame =
          this.duelFrame == null || dt >= 1 ? height : this.duelFrame + (height - this.duelFrame) * k;
      } else this.duelFrame = null;
      const height = g.practice?.shooting
        ? Math.max(15.6, 19.1 / aspect, 15.6 / g.s.zoom)
        : duelist
          ? this.duelFrame
          : b
            ? Math.max(35.8, 41 / aspect)
            : angle === Art.vespers.gallery
              ? Math.max(Art.vespers.galleryHeight, Math.min(22, 13.6 / aspect)) / g.s.zoom
            : g.range
              ? (Math.max(18.45, 23.26/aspect) + (g.range.skiff?1:g.range.ride.vision) * 2.92) / g.s.zoom
            : g.raid
              ? Math.max(15.3,20.62/aspect) / g.s.zoom
            : g.gale
              ? Math.max(17.5,22.4/aspect)/g.s.zoom
            : g.abbey
              ? Math.max(15.66, 22.04/aspect)/g.s.zoom
            : g.prism
              ? Math.max(17.32,21.34/aspect)/g.s.zoom
            : g.boarding
              ? Math.max(16.91, 21.36 / aspect) / g.s.zoom
            : g.vigil
              ? Math.max(g.vigil.strings?19.92:16.86,21.4/aspect) / g.s.zoom
            : g.caravan
              ? Math.max(18.62, 22.6 / aspect) / g.s.zoom
            : g.finale
              ? Math.max(23.87, 28.17 / aspect) / g.s.zoom
              : g.wreck
                ? Math.max(g.wave === 3 ? 25.882 : 21.823, 27.13 / aspect) / g.s.zoom
                : g.siege
                  ? Math.max(this.h < 700 ? 22.44 : 20.97, 26 / aspect) / g.s.zoom
                  : g.zone === 4
                    ? Math.max(21.16, Math.min(27.1, 15.74 / aspect)) / g.s.zoom
                    : g.zone === 3
                      ? Math.max(19.6, Math.min(25.6, 14.7 / aspect)) / g.s.zoom
                      : Math.max(g.town ? Art.vespers.townHeight : Art.vespers.arena(g) ? 15.47 : 16.7, Math.min(22, 11.2 / aspect)) / g.s.zoom;
      const h = height / 2,
        w = h * aspect;
      let tx = b ? 0 : g.h.x,
        tz = b ? 1 : g.h.z;
      const boss = g.enemies.find((e) => e.kind === 2);
      const limit = g.trail ? 23.04 : 10.7;
      if (!g.town && !g.range && !g.caravan && !g.raid && !g.vigil && !g.boarding && !boss && !g.delve) {
        // Give central enemies headroom under the wave announcement. Limit
        // the camera movement to keep the knight above the controls.
        const pad = this.w <= 550 ? 132 : this.h <= 520 ? 64 : this.w <= 760 ? 76 : 103;
        for (const e of g.enemies) {
          if (Math.abs(e.x - g.h.x) > 2.94) continue;
          const top = h + (e.z - g.h.z) * angle.floor - (angle === Art.vespers.original ? 1.514 : 1.82);
          const shift = Frost.clamp((height * pad) / this.h - top, 0, height * 0.101);
          tz = Math.max(-limit, Math.min(tz, g.h.z - shift / angle.floor));
        }
      }
      if (g.range) {
        const p = g.lock || g.sight || g.target;
        const amount = p ? Math.min(.24, 1.84 / Math.max(1, Frost.distance(p,g.h))) : 0;
        tx += p ? (p.x-g.h.x) * amount : 0;
        tz += (p ? (p.z-g.h.z) * amount : 0) - 1.1;
      } else if(g.raid){
        const p=g.lock||g.sight||g.nearest(g.h,9)||boss||g.raid.door;
        const weight=(p===g.raid.door?.112:.346)*(1-Frost.clamp((g.s.zoom-1)*1.26,0,.86));
        tx+=Frost.clamp((p.x-g.h.x)*weight,-w*.32,w*.32);
        tz+=Frost.clamp((p.z-g.h.z)*weight-1.16,-h*.505,h*.265);
      } else if (g.gale) {
        const p = boss || g.gale.owner;
        const weight = 1 - Frost.clamp((g.s.zoom - 1) * 1.34, 0, .84);
        tx += Frost.clamp((p.x-g.h.x)*.416*weight, -w*.35, w*.35);
        tz += Frost.clamp((p.z-g.h.z)*.431*weight-1.08, -h*.584, h*.365);
      }else if(g.abbey){
        const p = boss || g.abbey.owner, a = g.abbey.action;
        const aim = 1 - Frost.clamp((g.s.zoom-1) * 1.42, 0, .883);
        const pin = a?.stop?.post;
        const dx = (p.x-g.h.x)*.387 + (pin ? (pin.x-g.h.x)*.055 : 0);
        const dz = (p.z-g.h.z)*.446 + (pin ? (pin.z-g.h.z)*.043 : 0);
        tx += Frost.clamp(dx*aim, -w*.397, w*.397);
        tz += Frost.clamp(dz*aim - 1.393, -h*.646, h*.398);
      } else if(g.prism){
        const join=Frost.clamp((g.s.zoom-1)*1.29,0,.91);
        const face=boss||g.prism.owner;
        const offset=g.prism.copy?.locked?g.prism.copy.stand:null;
        const x=(face.x-g.h.x)*.327+(offset?(offset.x-g.h.x)*.084:0);
        const z=(face.z-g.h.z)*.392+(offset?(offset.z-g.h.z)*.092:0);
        tx+=Frost.clamp(x*(1-join),-w*.44,w*.44);
        tz+=Frost.clamp(z*(1-join)-1.54,-h*.62,h*.423);
      }else if (g.boarding) {
        const p = g.lock || g.sight || g.boarding.captain;
        const aim = 1 - Frost.clamp((g.s.zoom - 1) * 1.266, 0, 0.81);
        tx += Frost.clamp((p.x - g.h.x) * 0.316 * aim, -w * 0.366, w * 0.366);
        tz += Frost.clamp((p.z - g.h.z) * 0.344 * aim - 1.127, -h * 0.596, h * 0.33);
        [tx, tz] = Art.boarding.frame(g, p, tx, tz, height, this.w, this.h);
      } else if(g.vigil){
        const p=boss||g.vigil.tie?.lamp||g.vigil.order;
        const lock=1-Frost.clamp((g.s.zoom-1)*1.112,0,.853);
        const weight=(boss?.452:.189)*lock;
        tx+=Frost.clamp(p?(p.x-g.h.x)*weight:0,-w*.343,w*.343);
        tz+=Frost.clamp((p?(p.z-g.h.z)*weight:0)-(g.vigil.strings?2.881:1.441),-h*.592,h*.243);
      }else if(g.caravan){
        const c=g.caravan;
        const p=c.stopped ? c.site : c.cart;
        const root=c.stopped?.61:.32;
        const a=Frost.clamp((g.s.zoom-1)*1.56,0,.87);
        tx+=Frost.clamp((p.x-g.h.x)*root*(1-a),-w*.411,w*.411);
        tz+=Frost.clamp((p.z-g.h.z)*root*(1-a)-(c.stopped?1.42:2.27),-h*.66,h*.37);
      } else if (g.delve) {
        tz -= boss ? 1.51 : 0.63;
      } else if (g.finale) {
        const follow = Frost.clamp((g.s.zoom - 1) * 1.34, 0, 1);
        tx = g.h.x * (0.22 + follow * 0.76);
        tz = g.h.z * (0.332 + follow * 0.667) - 3.915 * (1 - follow);
      } else if (g.wreck) {
        const follow = Frost.clamp((g.s.zoom - 1) * 1.291, 0, 1);
        tx = g.h.x * (0.192 + follow * 0.71);
        tz = g.h.z * (0.276 + follow * 0.677) - (boss ? 3.126 : 1.179) * (1 - follow);
      } else if (g.siege) {
        const follow = Frost.clamp((g.s.zoom - 1) * 0.98, 0, 0.88);
        tx = g.h.x * (0.164 + follow * 0.94);
        tz = g.h.z * (0.316 + follow * 0.78) + (this.h < 700 ? 0.414 : -0.23);
        if (boss) tz += Frost.clamp(boss.z * 0.132 - 0.521, -1.58, 0.18) * (1 - follow);
      } else if (g.zone === 4 && boss) {
        tx += Frost.clamp((boss.x - g.h.x) * 0.54, -w * 0.52, w * 0.52);
        tz += Frost.clamp((boss.z - g.h.z) * 0.49 - 2.32, -h * 0.68, h * 0.49);
      } else if (g.zone === 3 && boss) {
        const lift = boss.intent?.shape === "dive" ? Math.sin(pi * (1 - boss.intent.t / boss.intent.max)) : 0;
        const dz = boss.z - g.h.z,
          dx = boss.x - g.h.x;
        tz += Frost.clamp(dz * 0.422 - 2.19 - 0.92 * lift, -h * 0.727, h * 0.419);
        tx += Frost.clamp(dx * 0.44, -w * 0.43, w * 0.43);
        tz = Frost.clamp(tz, -10.75, 10.75);
      } else if (boss) {
        // Leave room for the crown and fixed health meter. Keep the player
        // within the middle third even if the boss is across the court.
        const dz = boss.z - g.h.z,
          dx = boss.x - g.h.x;
        const pad = this.w <= 550 ? 157 : this.h <= 520 ? 67 : 118;
        const top = h + dz * angle.floor - (angle === Art.vespers.original ? 3.29 : 3.52);
        const adjust = Frost.clamp((height * pad) / this.h - top, 0, height * 0.143);
        tz = Frost.clamp(tz - adjust / angle.floor, -limit, limit);
        tx += Frost.clamp(dx, -w * 0.29, w * 0.29) * Frost.clamp(((Math.abs(dx) - w * 0.48) / w) * 2, 0, 1);
      }
      if (duelist) {
        tx = g.h.x + Frost.clamp((duelist.x - g.h.x) * 0.5, -0.58 * w, 0.58 * w) - 0.072 * w;
        tz = g.h.z + Frost.clamp((duelist.z - g.h.z) * 0.5, -0.73 * h, 0.73 * h) - 0.354;
        if (g.practice?.sluice) {
          tx += g.practice.sluice.ram ? 0.552 : g.practice.sluice.artillery ? 0.683 : g.zone ? 0.215 : 0.341;
          tz += g.zone ? -0.413 : 0.242;
        }
      }
      if (castingLane && Math.abs(g.h.x) < 5.83 && Math.abs(g.h.z) < 4.42) {
        tx = -0.884 - 0.087 * w;
        tz = -0.23 + g.h.z * 0.37;
      }
      if (g.practice?.shooting) {
        // Hold the three lanes still when runners cross the centre.
        tx = Frost.clamp(g.h.x * 0.42, -5, 5) - w * 0.071;
        tz = Frost.clamp((g.h.z - 5.46) * 0.55, -8, 2) - 0.87;
      }
      this.focus.x += (tx - this.focus.x) * k;
      this.focus.z += (tz - this.focus.z) * k;
      const cam = this.camera;
      Object.assign(cam, { top: h, bottom: -h, left: -w, right: w });
      cam.updateProjectionMatrix();
      const { x, z } = (this.origin = FrostFX.contact.camera(this, dt));
      cam.position.set(x, b ? 31 : angle.rise, z + (b ? 19.2 : angle.run));
      cam.lookAt(x, b ? 0 : 0.77, z);
      cam.updateMatrixWorld();
      this.scene.fog.near = b ? 49 : 34;
      this.scene.fog.far = b ? 68 : 55;
      if (b) this.pullBack(cam, h * 0.84 - 12);
    }
    project(p, y = 0) {
      if (this.game.range) y += Art.hills.offset(this, p);
      if (this.chase && !FrostPursuit.visible(this, p, y)) return [-1e5, -1e5];
      v.set(p.x, y, p.z).project(this.camera);
      return [((v.x + 1) * this.w) / 2, ((1 - v.y) * this.h) / 2];
    }
    point(x, y) {
      this.cast.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera);
      if (this.game.range) {
        const hit = Art.hills.pick(this);
        if (hit && (!this.chase || Frost.distance(hit, this.game.h) <= 46)) return hit;
      }
      if (this.chase) return FrostPursuit.pick(this, x, y);
      const p = this.cast.ray.intersectPlane(this.floor, new T.Vector3());
      return { x: p.x, z: p.z };
    }
    siteAt(x, y) {
      if (this.build) {
        if (this.vantage) return -1;
        const p = this.point(x, y);
        return Frost.plots.findIndex(
          (q) => q.need <= this.game.hall && Math.abs(p.x - q.x) < 3.25 && Math.abs(p.z - q.z) < 3.45,
        );
      }
      this.point(x, y);
      let id = -1,
        depth = Infinity;
      for (const house of this.houses?.children || []) {
        if (!house.visible) continue;
        house.updateWorldMatrix(true, true);
        const hit = this.cast.intersectObjects(
          house.children.filter((m) => m.isMesh && m.castShadow),
          false,
        )[0];
        if (hit && hit.distance < depth) {
          depth = hit.distance;
          id = house.userData.site;
        }
      }
      return Art.posthouse.hit(this, depth) ? Art.posthouse.site : id;
    }
    // Request exact mesh hits first, then allow a small screen-space margin
    // around the cursor. Depth wins between overlapping meshes, distance between
    // neighbours. Spawn order and the zoom factor must not pick the target.
    combatAt(x, y, pickup = false) {
      for (const label of this.lootLabels) {
        if (
          Math.abs(label.x - x) <= label.w &&
          Math.abs(label.y - y) <= label.h &&
          this.game.drops.includes(label.item) &&
          FrostFX.allowPickup(this, label.item.gear, true)
        )
          return label.item;
      }
      this.cast.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera);
      let target = null,
        depth = Infinity,
        close = null,
        nearest = 1;
      for (const e of this.game.enemies) {
        const unit = FrostPursuit.unit(this, e);
        const boss = e.kind === 2;
        const [u, v] = this.project(
          e,
          e.deep != null ? [1.07, 1.36, 2.065, 1.821, 2.183][e.deep] : boss ? 1.82 : 1.02,
        );
        const dx = Math.abs(x - u),
          dy = Math.abs(y - v);
        if (
          this.game.zone < 3 &&
          (dx > Math.max(42, unit * (boss ? 4.23 : 2.48)) || dy > Math.max(54, unit * (boss ? 3.01 : 2.24)))
        )
          continue;
        const model = this.units.get(e);
        if (model) {
          // Articulated limbs and weapons live under pivots. Skip
          // detached plates and decorations on hidden joints.
          const hit = this.game.range ? Art.hills.probe(this, model) : FrostSightline.distance(this.cast, model);
          if (hit < depth) {
            depth = hit;
            target = e;
          }
        }
        const r = Math.max(21, unit * (boss ? 1.02 : 0.59));
        const d = Math.hypot(dx / r, dy / Math.max(25, unit * (boss ? 1.76 : 1.01)));
        if (d < nearest) {
          nearest = d;
          close = e;
        }
      }
      if (this.freight) {
        const cargo = this.freight.userData.pick(this.cast, depth, x, y);
        if (cargo) return cargo;
      }
      if (FrostPhysics.training(this.game) && this.monuments) {
        const hit = this.cast.intersectObject(this.monuments, true).find((c) => c.object.userData.fixture);
        if (hit && hit.distance < depth) return hit.object.userData.fixture;
      }
      if (!target && this.game.delve) {
        const order = FrostCanalChart.pick(this, x, y);
        if (order) return order;
      }
      return target || (pickup && FrostFX.pickup(this, x, y)) || close;
    }
    // The guard bar belongs to #actions. Several smaller controls extend
    // past their parent box, especially when switching arms on a short PC
    // display. Reserve their *live* CSS rectangles, including remapped keys.
    static captionBounds() {
      const panels = document.querySelectorAll(
        "#hud > :not([hidden]), #combatCameras, #focusFoe, #beat, #soulTrack, " +
          "#postHud > *, #fieldArms, #gearDevice, #notice:not(:empty), #tip:not([hidden])",
      );
      const bounds = [];
      for (const panel of panels) {
        const r = panel.getBoundingClientRect();
        if (r.width && r.height) bounds.push(FrostViewport.rect(this,r));
      }
      return bounds;
    }
    // Expand blockers by the label's half-size. The nearest free centre
    // is on its projected row or on a blocker edge. Sweep each such row
    // through the gaps, keeping half-pixel centres for the 1 px outline.
    static freeCaption(occupied, x, y, w, h, width, height) {
      const min = w + 2.5,
        max = width - w - 2.5,
        top = h + 6.5,
        bottom = height - h - 11.5;
      if (min > max || top > bottom) return null;
      const u = Frost.clamp(Math.round(x) + 0.5, min, max);
      const v = Frost.clamp(Math.round(y) + 0.5, top, bottom);
      if (!occupied.some((o) => Math.abs(o.x - u) < o.w + w + 3 && Math.abs(o.y - v) < o.h + h + 2))
        return [u, v];
      const down = (n) => Math.floor(n - 0.5) + 0.5,
        up = (n) => Math.ceil(n - 0.5) + 0.5;
      const rows = [v];
      const spans = occupied
        .map((o) => {
          const a = o.w + w + 3,
            b = o.h + h + 2,
            lo = down(o.y - b),
            hi = up(o.y + b);
          rows.push(lo, hi);
          return { lo, hi, left: down(o.x - a), right: up(o.x + a) };
        })
        .sort((a, b) => a.left - b.left);
      let best = Infinity,
        spot = null;
      for (const row of rows) {
        const dy = (row - v) ** 2;
        if (row < top || row > bottom || dy >= best) continue;
        const gap = (left, right) => {
          if (left > right) return;
          const col = Frost.clamp(u, left, right);
          const d = (col - u) ** 2 + dy;
          if (d < best) {
            best = d;
            spot = [col, row];
          }
        };
        let start = min;
        for (const box of spans) {
          if (row <= box.lo || row >= box.hi || box.right <= start) continue;
          if (box.left >= max) break;
          gap(start, box.left);
          start = box.right;
          if (start > max) break;
        }
        gap(start, max);
      }
      return spot;
    }
    dropLabels() {
      this.lootLabels = [];
      const g = this.game,
        c = this.ctx;
      if (!g.drops.length) return;
      const compact = this.w < 640 || this.h < 520;
      const sz = compact ? 11 : 13,
        h = compact ? 10 : 12;
      const labels = this.lootLabels;
      const occupied = [g.h, ...g.enemies].map((p) => {
        const unit = FrostPursuit.unit(this, p);
        const boss = p.kind === 2;
        const [x, y] = this.project(p, boss ? 2.08 : 1.19);
        return { x, y, w: unit * (boss ? 1.05 : 0.633), h: unit * (boss ? 1.79 : 1.17) };
      });
      // Objective clicks are resolved before loot. Keep an entire label
      // outside the housing, seal and caption, not just its centre.
      const bounds = FrostView.captionBounds();
      if (g.vigil) bounds.push(...FrostNightmap.reserved(this));
      for (const r of bounds)
        occupied.push({
          x: (r.left + r.right) / 2,
          y: (r.top + r.bottom) / 2,
          w: (r.right - r.left) / 2,
          h: (r.bottom - r.top) / 2,
        });
      if (g.caravan) {
        for (const p of FrostCaravan.interactable(g.caravan)) {
          const [x, y] = this.project(p, 1.03);
          const r = p === g.caravan.cart ? 33 : 28;
          occupied.push({ x, y, w: r, h: r });
        }
      }
      c.save();
      c.font = "bold " + sz + "px 'Noto Serif CJK SC',serif";
      c.lineWidth = 1;
      const pin = FrostGlean.get(g);
      const byValue = g.drops.filter(d=>FrostGlean.visible(g,d.gear,this.gleanMode)).sort((a, b) =>
        Number(b.gear===pin)-Number(a.gear===pin) || b.gear.tier - a.gear.tier);
      for (const item of byValue) {
        const [x, y] = this.project(item, 1.46);
        const unit = FrostPursuit.unit(this, item);
        if (x < 0 || x > this.w || y < 0 || y > this.h) continue;
        const { tier } = item.gear;
        const name = (item.gear===pin?"✦ ":"")+item.gear.name;
        const w = Math.ceil(c.measureText(name).width / 2) + 9;
        const point = FrostView.freeCaption(occupied, x, y, w, h, this.w, this.h);
        if (!point) continue;
        const [u, v] = point;
        const color = ["#e6decb", "#88d8ff", "#e4abff", "#ffb444"][tier];
        const tag = { x: u, y: v, w, h, item, color, name };
        occupied.push(tag);
        labels.push(tag);
        // Paint all leaders first. A common item's line must never cross
        // the lettering of a more valuable drop in the same pile.
        const stand = this.items?.get(item)?.userData;
        const shift = stand?.foot;
        const moved = shift && (shift.x !== item.x || shift.z !== item.z);
        if (moved || Math.abs(x - u) > 2 || Math.abs(y - v) > 2) {
          c.strokeStyle = color + "73";
          c.beginPath();
          const jewel = stand?.jewel;
          const end = jewel && this.project(jewel, jewel.y);
          if (end && end[0] >= 0 && end[0] <= this.w && end[1] >= 0 && end[1] <= this.h)
            c.moveTo(end[0], end[1]);
          else c.moveTo(x, y + 0.387 * unit);
          c.lineTo(u, v);
          c.stroke();
        }
      }
      for (const { x: u, y: v, w, item, color, name } of labels) {
        c.fillStyle = "#070b12da";
        c.strokeStyle = color + (item.gear.tier > 1 ? "c9" : "75");
        c.beginPath();
        c.roundRect(u - w, v - h, w * 2, h * 2, 3);
        c.fill();
        c.stroke();
        c.fillStyle = color;
        c.fillText(name, u, v + sz * 0.378);
      }
      c.restore();
    }
    timed(o, life, tick) {
      this.scene.add(o);
      // Do not age freshly spawned sparks by the earlier substeps.
      this.fx.push({ o, life, age: -this.elapsed, tick });
    }
    pulse(p, color, r) {
      const ring = circle(1, color, 0.095);
      ring.position.set(p.x, 0.085, p.z);
      this.timed(ring, 0.46, (t) => {
        ring.scale.setScalar(r * (1 - (1 - t) ** 3));
        ring.material.opacity = 1 - t;
      });
    }
    sparks(p, color, n) {
      const pts = [],
        speeds = [];
      for (let i = 0; i < n; i++) {
        pts.push(p.x, 0.9, p.z);
        speeds.push((Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6);
      }
      const geo = new T.BufferGeometry(),
        a = new T.Float32BufferAttribute(pts, 3);
      geo.setAttribute("position", a);
      const m = new T.Points(
        geo,
        new T.PointsMaterial({
          color,
          size: 4.8,
          sizeAttenuation: false,
          map: Art.haze,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      this.timed(m, 0.44, (t) => {
        for (let i = 0; i < pts.length; i += 3)
          a.setXYZ(
            i / 3,
            pts[i] + speeds[i] * t,
            0.8 + speeds[i + 1] * t - 4 * t * t,
            pts[i + 2] + speeds[i + 2] * t,
          );
        a.needsUpdate = true;
        m.material.opacity = 1 - t;
      });
    }
    // A killing strike can open the draft before poseUnits ever sees the
    // fallen enemy. Retire the outgoing wave immediately on resumption.
    // Keep the floor, unclaimed drops, hero, camera, and preloaded models.
    nextHuntWave() {
      FrostRewind.forget(this);
      FrostVitality.clear();
      FrostCadence.reset(this);
      for (const actor of this.units.values()) {
        if (actor.userData.cinders) FrostFX.cinders.remove(actor);
        if (actor.userData.rime) FrostFX.rime.thaw(this, actor);
        if (actor.userData.binding) release(actor.userData.binding);
        if (actor.userData.trace) release(actor.userData.trace);
        release(actor);
      }
      this.units.clear();
      for (const effect of this.fx) release(effect.o);
      this.fx.length = this.text.length = 0;
      if (this.chase) this.chase.lastBlow = this.chase.follow = null;
      this.hold = this.freeAt = 0;
      this.floorHit = this.guardArc = this.flare = this.finishStroke = this.impulse = null;
    }
    event(type, p) {
      if (type === "wave" && p > 1 && this.game.moot) this.nextHuntWave();
      if (type === "gale" && this.game.gale) return FrostGaleArt.event(this,p);
      if (type === "flagArt" && this.game.moot) return FrostBattleflagArt.event(this,p);
      if (type === "streamer" && this.game.moot) return FrostStreamerArt.event(this,p);
      if (type === "groundStrike") {
        this.floorHit = p;
        return;
      }
      const h = this.game.h;
      if (type === "talisman") FrostFX.amulets.event(this, p);
      if (type === "gearwork") FrostFX.gadgets.event(this, p);
      FrostFX.astral.event(this, type, p);
      if (this.game.siege || this.game.practice?.sluice) FrostFX.barrage.event(this, type, p);
      if (type.startsWith("raid"))this.raidFx?.event(type,p);
      if (type === "relief" && this.game.siege?.relief) FrostFX.relief.event(this,p);
      if (this.game.wreck) FrostFX.undertow.event(this, type, p);
      if (this.song) this.song.event(type, p);
      if (this.watches) this.watches.event(type,p);
      if (this.game.delve) {
        FrostFX.discharge.event(this, type, p);
        FrostCanalChart.event(this, type, p);
      }
      if (type === "rearm") {
        const actor = p === h ? this.hero : this.units.get(p);
        FrostFX.wear.clear(actor);
        for (const f of this.fx) if (actor && f.o.userData.fixedTo === actor) f.age = f.life;
      }
      if (type === "hit" && p.contact?.part != null) Art.plates.burst(this, p.unit, p.contact);
      if ((type === "obstacle" || type === "collision") && p.block)
        this.monuments?.userData.bump?.(p, this.t);
      if (type === "splinter") this.freight?.userData.impact(p);
      FrostFX.contact.event(this, type, p);
      if (type === "contact" && p.lethal && !p.defender) {
        if (this.chase && !p.boss && Math.hypot(p.x - h.x, p.z - h.z) < 4.17) {
          this.chase.lastBlow = {
            time: this.t,
            x: p.x,
            z: p.z,
            angle: p.point?.push ?? p.angle,
            distance: Math.min(1.361, (p.point?.speed ?? 1) * 0.77 + 0.16),
          };
        }
        if (this.game.art.cut && ["blade", "cross"].includes(p.source))
          this.finishStroke = { cut: this.game.art.cut, time: this.t, age: this.game.art.cut.age };
      }
      if (type === "hit" && p.contact?.temper?.shock) FrostFX.cinders.quench(this, p);
      if (type === "starBurst") FrostFX.starlight.erupt(this, p);
      FrostFX.blades.event(this, type, p);
      FrostFX.volley.event(this, type, p);
      FrostFX.bank.event(this, type, p);
      FrostFX.hunt.event(this, type, p);
      if (type === "warband") FrostFX.warband.event(this, p);
      if (type === "regalia") FrostFX.regalia.event(this, p);
      if(type==="kindle"||type==="recallLight"||type==="lightStrike")Art.waylight.event(this,type,p);
      if(type==="coach" && this.passage)Art.passage.event(this,p);
      if (type === "roadborn") FrostFX.roadborn.event(this, p);
      if (type === "boarding") FrostFX.boarding.event(this, p);
      if (type === "tether") Art.capstans.event(this, p);
      if (type === "mirror") Art.prism.event(this,p);
      if (type === "marionette") FrostFX.marionette.event(this, p);
      if (type.startsWith("pact")) FrostFX.companions.event(this, type, p);
      if (type === "awaken" || type === "ore" || type.startsWith("soul")) FrostFX.souls.event(this, type, p);
      if (type === "mark") this.pulse(p, 0xffdf8d, 0.54);
      if (type === "gather") FrostFX.conduit.gather(this, p);
      if (type === "cast") FrostFX.cast(this, p);
      if (type === "bolt") FrostFX.lightning(this, p);
      if (type === "ward" || type === "absorb") FrostFX.tide.ward(this, p, type === "absorb");
      if (type === "tidalCut") FrostFX.tide.splash(this, p, true);
      if (type === "sigil") FrostFX.mark.burst(this, p);
      if (type === "ember") FrostFX.mark.ember(this, p);
      if (type === "orbStop" || (type === "blast" && p.shape === "lob")) return FrostFX.orbs.burst(this, p);
      if (type === "blast" && p.shape === "eclipse") return;
      if (type === "blast" && (p.shape === "fan" || p.shape === "dive")) {
        if (p.shape === "fan") FrostFX.tide.breath(this, p);
        else FrostFX.tide.splash(this, p);
        return;
      }
      if (type === "blast") {
        FrostFX.eruption(this, p, false);
        this.pulse(p, 0xff280d, p.r);
        this.sparks(p, 0xff6229, 45);
      }
      if (type === "level") this.sparks(h, 0xffb938, 28);
      if ((type === "opening" || type === "punish") && this.pc?.numbers !== 2) {
        const riposte = type === "punish";
        this.text.push({
          x: p.x,
          z: p.z,
          t: 0,
          side: riposte ? 19 : -9,
          s: riposte ? (p.turned ? "追斩" : "趁隙") : "空门",
          c: riposte ? "#ffcb7a" : "#88ffe0",
          title: true,
        });
      }
      if (type === "contact" && p.broken) {
        this.text.push({ x: p.x, z: p.z, t: 0, side: 0, s: "破防", c: "#ffb04e", title: true });
      }
      if (type === "padding" && this.pc?.numbers !== 2 && p.saved > 0) {
        this.text.push({
          x: h.x,
          z: h.z,
          t: 0,
          crit: false,
          side: p.rivet ? p.rivet * 54 : 54,
          echo: true,
          s: (p.rivet ? "侧鳞偏斜 " : FrostLining.zones[p.zone] + " 缓冲 ") + p.saved,
          c: "#a7e6d9",
        });
      }
      if (type === "hit" || type === "hurt") {
        if (this.feedback && !this.exhibit) {
          if (type === "hurt") FrostVitality.lose(this.game, h, p);
          else FrostVitality.lose(this.game, p.unit, p.n, p.contact, p.crit);
        }
        const density = this.pc?.numbers;
        if (
          density === 2 ||
          (density === 1 &&
            type === "hit" &&
            !p.crit &&
            !p.contact?.gap &&
            !p.contact?.wear?.broken &&
            !p.contact?.broken &&
            !p.contact?.lethal &&
            !p.contact?.heavy)
        )
          return;
        const a = type === "hurt" ? h : p.unit;
        this.text.push({
          x: a.x,
          z: a.z,
          t: 0,
          crit: p.crit,
          side: type === "hurt" ? -18 : 0,
          echo:
            type === "hit" &&
            ["echo", "sigil", "scorch", "volley", "starFire", "starArc"].includes(p.contact?.source),
          s:
            type === "hurt"
              ? "−" + p
              : (p.contact?.gap
                  ? "穿隙 +" + p.contact.gap + "%　"
                  : p.contact?.wear?.broken
                    ? "断扣　"
                    : p.contact?.leverage
                      ? "发力　"
                      : "") + p.n,
          c:
            type === "hurt"
              ? "#ff7962"
              : p.contact?.gap
                ? "#85eff7"
                : p.crit
                  ? "#ffd363"
                  : p.contact?.star >= 0
                    ? FrostLattice.paths[p.contact.star].color
                    : p.contact?.leverage
                      ? "#a1fada"
                      : p.contact?.source === "echo"
                        ? "#85ffef"
                        : "#fff7e0",
        });
      }
    }
    poseUnits() {
      const g = this.game;
      for (const [e, o] of this.units)
        if (!g.enemies.includes(e)) {
          this.units.delete(e);
          if (e.hp <= 0) {
            if (this.rewind?.field) FrostRewind.falling(this, e, o);
            if (o.userData.cinders) FrostFX.cinders.remove(o);
            if (o.userData.rime) FrostFX.rime.thaw(this, o, true);
            if (o.userData.binding) release(o.userData.binding);
            if (o.userData.trace) release(o.userData.trace);
            const remnant = {
              ...e,
              wind: null,
              intent: null,
              order: null,
              rush: null,
              stun: 0,
              swing: 0,
              walk: 0,
              breach: 0,
            };
            if (e.boarder != null) {
              Art.boarding.surrender(this, o, e, remnant);
              continue;
            }
            if(e.plunder!=null){
              this.timed(o,e.kind===2?1.68:1.21,u=>{
                remnant.fall=u;
                o.userData.pose(remnant,this.t);
              });
              continue;
            }
            const topple = FrostTopple.plan(g, e);
            if (topple) remnant.landing = { knee: new T.Vector3(), shoulder: new T.Vector3() };
            const fall = FrostPhysics.fall(g, e);
            if (fall) FrostFX.surface.disarm(this, e, o);
            if (e.knell) Art.knell.drop(this, e, o);
            this.timed(o, e.anchor ? 0.361 : e.kind === 2 ? 1.269 : 0.921, (u) => {
              if (topple) FrostTopple.at(topple, u, remnant);
              else FrostPhysics.tumble(fall, u, remnant);
              o.userData.occlude?.(g.h, this.chase ? 2 : 1);
              o.userData.pose(remnant, this.t);
              if (remnant.height && !o.userData.resting) o.position.y += remnant.height;
              if (e.anchor) {
                o.rotation.y += 0.19;
                o.scale.setScalar(Math.max(0.002, 1 - u * u));
              }
            });
            if (topple) FrostFX.topple.begin(this, topple, remnant);
          } else release(o);
        }
      for (const e of g.enemies) {
        if (!this.units.has(e)) {
          const model = this.garrison?.take(e) ?? Art.contours.actor(() =>
            e.plunder === 2 ? Art.siegeRam.create(g.raid.level) :
            e.plunder != null ? Art.blackguard.create(e.plunder) :
            e.gale ? FrostDevourer.actor(e,this) :
            e.chainbearer ? Art.penitent.create(g.abbey.level) :
            e.lookingGlass ? Art.backlight.create(g.prism.level) :
            e.boarder != null ? Art.boarding.create(e.boarder) :
            e.marionette ? Art.marionette.create() :
            e.roadborn != null ? Art.roadborn.create(e.roadborn) :
            e.mooring != null
              ? Art.bindings.make(e)
              : e.hollow != null
                ? Art.hollow(e.hollow, false, e.elite)
                : e.deep != null
                  ? e.deep < 2
                    ? Art.reefHunter(e.deep, false, g.wreck.port)
                    : Art.leviathan(e.deep, false, g.wreck.port)
                  : e.carapace
                    ? Art.carapace(e.kind)
                    : e.creature
                      ? Art.creature(e.creature)
                      : g.zone === 4
                        ? e.anchor
                          ? Art.clockAnchor()
                          : Art.keeper()
                        : g.zone === 3
                          ? Art.drake()
                          : Art.warrior(e.kind, e.tutor ?? e.province ?? g.zone, [], false, null, {
                              elite: e.elite,
                              vault: !!g.trail,
                              night: !!g.vigil,
                              knell: !!e.knell,
                              reflection: !!e.mimic,
                            }),
          );
          this.units.set(e, model);
          this.scene.add(model);
        }
        const actor = this.units.get(e);
        const rig = actor.userData;
        if (g.wreck) rig.occlude(g.h, this.chase ? 2 : 1);
        if (rig.canBind && e.wind) Art.bindSteel.approach(this, e, actor);
        FrostFX.cinders.prepare(this, actor, e);
        rig.altitude = this.rangeGround?.userData.highlands?.altitude;
        rig.pose(e.legend != null ? Art.spoor.pose(e,g) : e, this.t, g);
        FrostFX.cinders.attach(this, actor, e);
        this.treads.contact(actor, false, e.kind === 2);
        FrostFX.starlight.track(actor, e, g, this.t);
        // The simulation also shortens frost on bosses and may cancel it on
        // death. Never let a cosmetic timer outlive the actual control effect.
        const icy = FrostConditions.ice(e);
        if (icy > 0) {
          if (!rig.binding) {
            rig.binding = FrostFX.binding();
            rig.arrival = this.t;
            actor.add(rig.binding);
          }
          rig.binding.scale.y = Frost.clamp(Math.min((this.t - rig.arrival) * 8, icy * 6), 0.05, 1);
          FrostFX.rime.grow(this, actor, e, icy);
        } else if (rig.binding) {
          FrostFX.rime.thaw(this, actor);
          release(rig.binding);
          rig.binding = null;
        }
      }
    }
    objects(dt, posed = false) {
      const g = this.game;
      if (!posed) this.poseUnits();
      const { flying, wells } = g.art.volley;
      const active = [...g.shots, ...g.danger, ...g.drops, ...flying, ...wells];
      if (g.pet?.plumes) for (const ray of g.pet.plumes.rays) if (!ray.ended) active.push(ray);
      for (const [e, o] of this.items)
        if (!active.includes(e)) {
          release(o);
          this.items.delete(e);
        }
      for (const p of active) {
        if (!this.items.has(p)) {
          const m =
            p.shape === "lob" || p.comet
              ? FrostFX.orbs.projectile(p)
              : flying.includes(p) || wells.includes(p)
                ? FrostFX.volley.build(p)
                : p.gear
                  ? FrostFX.drop(p.gear, this)
                  : p.r
                    ? FrostFX.astral.alarm(p)
                    : p.flight?.limit
                      ? FrostFX.phosphor.bolt(this, p)
                      : p.flight
                        ? FrostFX.hunt.feather(p)
                        : FrostFX.missile(p, g.zone);
          this.scene.add(m);
          this.items.set(p, m);
        }
        const m = this.items.get(p);
        m.position.set(p.x, p.gear || p.r ? 0.065 : p.comet || p.plume ? p.y : 0.95, p.z);
        m.userData.animate?.(this.t);
      }
      this.fx = this.fx.filter((f) => {
        f.age += dt;
        if (f.age >= f.life) {
          if (!this.rewind?.field || !FrostRewind.retire(this, f.o)) release(f.o);
          return false;
        }
        f.tick(f.age / f.life);
        return true;
      });
    }
    draw(dt, sample = false) {
      this.t += dt;
      Art.laurels.step(this);
      if (this.south) return FrostSouth.draw(this, dt);
      if (this.game.town) Art.picket.refresh(this);
      if (this.game.town) FrostFlagstaffArt.step(this);
      if (this.game.town && (this.harborKite || this.game.s.kites?.display >= 0)) Art.skyPier(this);
      if (this.stroll) return FrostPromenade.draw(this, dt);
      const t = this.t,
        g = this.game,
        h = g.h;
      if (!this.exhibit) this.cameraStep(dt);
      if (g.range) {
        Art.highlands.step(this, this.rangeGround, dt);
        Art.soundfront.step(this, this.rangeFront, dt);
        Art.waystones.step(this, this.rangeSites, dt);
        Art.lanternRoad.step(this,this.rangeRoads,dt);
        if (g.s.packtrain.slot>=0 && !this.rangeMule) {
          this.rangeMule = Art.packMule.build(this);
          this.scene.add(this.rangeMule);
        }
        if (this.rangeMule) Art.packMule.step(this,this.rangeMule,dt);
        Art.wayfarers.step(this, this.rangeCart, dt);
        Art.bivouac.step(this,this.rangeTent,dt);
        Art.wildlife.step(this, this.rangeFauna, dt);
        if (g.range.scout && !this.rangeScout) {
          this.rangeScout = Art.soar.build(this);
          this.rangeKites = Art.kite.build(this);
          this.scene.add(this.rangeScout, this.rangeKites);
        }
        if (this.rangeScout) {
          Art.soar.step(this, this.rangeScout, dt);
          Art.kite.step(this, this.rangeKites, dt);
        }
      }
      if (g.result) this.aftermath += dt;
      let knight = FrostFencing.pose(g);
      // A room transition cancels the simulation's live hit sets. Let
      // the arms finish the last stroke, without starting another one.
      if (this.finishStroke) {
        const { time, cut, age } = this.finishStroke;
        const progress = age + this.t - time;
        if (
          h.dash > 0 ||
          g.art.held ||
          g.art.guard ||
          g.art.assault ||
          (g.art.cut && g.art.cut !== cut) ||
          progress >= cut.life
        )
          this.finishStroke = null;
        else if (!g.art.cut && (!h.walk || g.result) && (g.intro > 0 || g.result)) {
          knight = {
            ...h,
            cast: 0,
            combo: cut.combo,
            cut: { ...cut, age: progress, bite: Art.longarms.stops.get(cut) ?? cut.bite },
            angle: cut.angle,
          };
        }
      }
      // A blade or haft needs the live defender for clearance.
      // A bind resolves in the opposite direction, with the hero first.
      const posed =
        ((knight.cut?.id <= 2 || FrostTechniques.uses(knight.cut?.id)) &&
          !knight.cut.crossing &&
          !knight.cut.wide) ||
        Art.measure.withdrawing(g.art);
      if (posed) this.poseUnits();
      if (this.rangeSkiff) Art.skiff.reset(this);
      if (this.rangeHart) Art.rider.reset(this);
      this.hero.userData.altitude = this.rangeGround?.userData.highlands?.altitude;
      this.hero.userData.breeze = this.rangeGround?.userData.highlands?.coating;
      this.hero.userData.paving = g.town && !this.build ? this.people?.userData.paving : null;
      this.hero.userData.pose(
        g.result === "defeat" && !g.delve?.left
          ? { ...h, swing: 0, walk: 0, fall: Math.min(0.69, this.aftermath / 0.982) }
          : knight,
        t,
        g,
        !!(this.rangeHart && this.hero.userData.saddleRig && (g.range?.skiff || g.range?.ride.mix > 0)),
      );
      if (g.range && this.rangeHart) {
        const seat = Art.hart.step(this, this.rangeHart, dt);
        if (g.range.ride.mix > 0) Art.rider.step(this, seat, dt);
        Art.skiff.step(this,this.rangeSkiff,dt);
        Art.shoals.step(this,this.rangeShoals,dt);
      }
      if (this.floorHit) {
        this.treads.strike(this.floorHit);
        this.floorHit = null;
      }
      FrostDaylight.melee(this.scene,g);
      this.waylight?.step(t);
      this.duelLights?.step(t,dt);
      this.capstans?.step(t,dt);
      this.hero.visible = !this.build && !(g.range?.skiff?.cover >= .97);
      if (g.range) Art.wayneedle.step(this);
      else this.ring.visible = !this.build;
      FrostFX.companions.draw(this, t);
      if (g.gadget || this.gearwork || this.gearAim) FrostFX.gadgets.draw(this);
      if (this.standard) {
        this.standard.userData.wind?.(t);
        // Keep the rally marker from obscuring characters and floor warnings.
        const pole = this.standard.position;
        const behind = (u) => Math.abs(u.x - pole.x) < 1.12 && u.z > pole.z - 2.45 && u.z < pole.z + 0.63;
        const lower = behind(h) || (!g.town && (g.enemies.some(behind) || g.danger.some(behind)));
        const target = lower ? 0.047 : g.town ? 1 : 0.823;
        const scale = this.standard.scale.x;
        this.standard.scale.setScalar(scale + (target - scale) * Math.min(1, dt * 22));
      }
      this.light.position.set(h.x, 2.6, h.z + 1);
      const f = this.flare;
      if (f) {
        const bright = Math.max(0, 1 - f.time / 0.178) ** 2;
        this.light.position.lerp(v.set(f.x, f.y, f.z + 0.43), bright);
        this.light.color.set(0xffeccf).lerp(this.frostTint.set(f.hot), bright);
        this.light.intensity = 3.6 + (this.feedback ? 24 : 9) * f.strength * bright;
        if ((f.time += dt) > 0.178) this.flare = null;
      } else {
        this.light.color.set(0xffeccf);
        this.light.intensity = 3.6;
      }
      this.ring.position.set(h.x, 0.049, h.z);
      FrostFX.contact.guardGuide(this);
      const shield = h.ward > 0;
      this.ring.material.color.set(shield ? 0x64ffe2 : 0xffd47e);
      this.ring.material.depthTest = g.zone < 3 && !g.delve && !g.caravan && !g.boarding;
      this.ring.renderOrder = g.zone >= 3 || g.delve || g.caravan || g.boarding ? 6 : 0;
      if (g.caravan || g.boarding) {
        this.silhouette.visible=true;
      } else if (g.delve) {
        // The foreground cutaway already clears roofs and furniture.
        // A second pass over the entire knight is only needed if
        // another actor or the closed portcullis can be in the way.
        const dx = this.camera.position.x - h.x,
          dz = this.camera.position.z - h.z;
        const length = Math.max(0.01, Math.hypot(dx, dz));
        const blocks = (p, r) => {
          const x = p.x - h.x,
            z = p.z - h.z;
          const ahead = (x * dx + z * dz) / length;
          return ahead > -r && ahead < Math.min(length, 5 + r) && Math.abs(z * dx - x * dz) < r * length;
        };
        this.silhouette.visible =
          g.enemies.some((e) => blocks(e, e.kind === 2 ? 4.37 : 1.814)) ||
          (!g.delve.map.opened && blocks(FrostCatacomb.point(g.delve.map.door[1]), 3.33));
      } else if (g.zone >= 3) {
        const boss = g.siege || g.wreck ? g.enemies.find((e) => e.kind === 2) : g.enemies[0];
        this.silhouette.visible =
          (!!g.wreck &&
            g.enemies.some(
              (e) => Math.abs(h.x - e.x) < (e.deep === 4 ? 7.69 : 3.68) && Math.abs(h.z - e.z) < 7.391,
            )) ||
          (!!boss && h.z - boss.z < 2.65 && Math.abs(h.x - boss.x) < 7.6 && h.z - boss.z > -10.9);
      }
      this.ring.scale.setScalar(shield ? 1 + 0.057 * Math.sin(t * 6) : 1);
      Art.stairs.marks(this);
      this.freight?.userData.advance(t, h);
      if (this.monuments) {
        this.monuments.userData.advance(t, h, this.chase ? this.camera.position : null);
        this.weather.position.set(this.focus.x, 0, this.focus.z);
      }
      if(this.passage)this.passage.update();
      if (g.zone === 3 || g.siege || g.wreck || g.delve || g.finale || g.caravan || g.boarding) this.seaTime.value = t;
      if (g.abbey) this.seaTime.value = this.feedback ? t : 0;
      if (g.town) {
        this.gate.userData.spin(t);
        if (this.lockspan) Art.lockspan.animate(this, t);
        this.posthouse?.move(t, this.lampScale);
        Art.harborlife.update(this, t);
        Art.seasonal.advance(this, t);
        Art.carillon.advance(this, t);
        Art.tidewheel.advance(this, t);
        Art.tributes.draw(this,t);
        this.portLights?.userData.animate?.(t,this.lampScale);
        if (this.flagCode && (!this.software || this.needsBackdrop))
          for (const pole of this.ensign.children) pole.userData.gust(t);
        if (this.beam) {
          this.beam.rotation.y = -1.19 + t * 0.397;
          this.beam.visible = !this.software || this.vantage === 5 || this.vantage === 4;
        }
        this.seaTime.value = t;
        // A foreground roof can cover the portal in an oblique city view.
        const rotor = this.gate.userData.rotor;
        const parent = this.software && this.vantage ? this.landscape : this.scene;
        if (rotor.parent !== parent) parent.add(rotor);
        // In a fixed software panorama include pedestrians in the depth-tested
        // city pass. On the road and on GPU they are articulated each frame.
        if (this.people.parent !== parent) parent.add(this.people);
        if (this.machines.parent !== parent) parent.add(this.machines);
        if (!this.software || !this.vantage || this.needsBackdrop)
          for (const hub of this.machines.children) {
            Art.automata.advance(hub, t);
          }
        if (!this.software || !this.vantage) this.people.userData.walk(t);
        else if (this.needsBackdrop) this.people.userData.walk(1.7);
        for (const smoke of this.chimneys.children) smoke.userData.advance(t, this.camera);
        this.torch.intensity = (39 + 4 * Math.sin(t * 8) + 3 * Math.cos(t * 17)) * this.lampScale;
        this.gateLight.intensity = Art.obelisk.pulse(t);
        for (const m of this.houses.children) {
          const dz = m.position.z - h.z;
          const shown =
            this.software || this.build || Math.abs(m.position.x - h.x) > 3.14 || dz < 1.9 || dz > 8.5;

          m.visible = shown;
        }
      }
      if (this.fire) {
        const {material} = this.fire;
        const budget = this.quality === "fast" || (this.software && this.quality !== "fine") ? 7 : 14;
        if (material.defines.STEPS !== budget) {
          material.defines.STEPS = budget;
          material.needsUpdate = true;
        }
        this.fire.userData.time.value = t;
      }
      if (this.weather) this.weather.visible = !g.range && !this.build && !this.seasonal && !g.gale && !g.raid && !g.vigil && !g.boarding && !g.prism && !g.abbey;
      if (this.weather?.visible) this.weather.userData.advance(t, this.feedback, this.quality);
      const rain = this.scene.userData.rain;
      if (rain && !g.range) rain.set(+this.weather.visible, this.feedback && this.quality !== "fast" ? t : 0);
      if (!g.result && !g.range?.skiff && !(g.range?.ride.mix>.15)) this.treads.contact(this.hero, true);
      this.objects(dt, posed);
      if (g.range) Art.spoor.step(this, this.rangeSpoor, dt);
      if (g.moot) {
        if (g.gale) {
          Art.headland.step(this,dt);
          FrostGaleArt.update(this);
        } else FrostStreamerArt.update(this,dt);
        FrostBattleflagArt.update(this);
        if (g.moot.tour) FrostWayfireArt.update(this);
        if (g.moot.rival || this.pacer) FrostPacerArt.update(this,dt);
      }
      this.treads.update();
      if (this.rewind?.keeper || FrostRewind.encounter(this)) FrostRewind.record(this);
      if (this.breath) Art.breath.step(this, dt);
      if (sample) return;
      Art.watchtrail.update(this);
      if (g.siege || g.practice?.sluice) FrostFX.barrage.step(this);
      if (g.siege?.relief) FrostFX.relief.step(this,dt);
      if (g.wreck) FrostFX.undertow.step(this);
      if (this.song && this.song.draw(t)) return;
      if (g.delve) FrostFX.phosphor.step(this);
      if (this.court) Art.mirrorCourt.advance(this,t);
      if (this.boardDeck) {
        this.boardDeck.update(t, dt);
        this.boardDeck.mask(this.camera);
      }
      if(this.raidCity){
        this.raidCity.update(t,dt,this.camera);
        this.raidFx?.update(dt);
        this.raidCity.mask(this.camera,g.h,g.enemies,g.raid.door);
      }
      if(this.vigilCity){
        this.vigilCity.update(t,dt,this.camera);
        this.watches?.update(t,dt);
        this.vigilCity.mask(this.camera,g.h,g.enemies,g.vigil.order||g.vigil.tie?.lamp);
      }
      if (g.town && (!this.software || this.needsBackdrop || (this.liveArrival && !this.water?.key)))
        this.reflectHarbor();
      this.scene.userData.duel = FrostDaylight.marks(this);
      if (this.software && !g.range && !this.chase && !this.liveArrival) this.drawCached();
      else {
        this.scene.background = this.scene.fog.color;
        this.landscape.visible = true;
        const cut = this.chase?.clipped;
        if (cut) {
          if (this.gl.shadowMap.needsUpdate) cut.restore();
          else cut.update(this.camera);
          cut.render(this.camera);
        } else if (this.liveArrival) this.gl.render(this.scene, this.camera);
        else Art.lighting.render(this, this.scene, this.camera);
      }
      this.scene.userData.duel = null;
      if (this.software && this.quality !== "fine" && !g.town && !this.frozen) Art.antialias.resolve(this);
      this.labels(dt);
    }
    get surfaceKey() {
      if(Art.vespers.arena(this.game))return 'apse/'+this.game.zone;
      if(this.game.gale)return "headland";
      if(this.game.abbey)return "abbey/"+this.game.abbey.level;
      if(this.game.prism)return "prism/"+this.game.prism.level;
      if (this.game.boarding) return "boarding";
      if(this.game.caravan)return FrostRidgeline.frame(this.game.caravan).signature;
      if (this.game.delve) return "canals";
      return this.game.trail
        ? "crossing"
        : this.build
          ? "plan" + this.vantage + "/" + this.mood
          : this.game.zone;
    }
    get liveArrival() {
      if (this.arrivalDay == null) return false;
      const { s, town } = this.game;
      return town && !this.build && !this.stroll && !this.south && !s.paused &&
        s.civic.day === this.arrivalDay && s.time < this.arrivalUntil && !this.surfaces.has(-1);
    }
    get needsBackdrop() {
      if (!this.software || this.game.range || this.stroll || this.chase || this.south || this.liveArrival) return false;
      const last = this.surfaces.get(this.surfaceKey);
      if (!last || last.design !== Art.picket.scenery(this) || last.quality !== this.quality) return true;
      return !!this.vantage && (last.crowd !== this.crowdSignature || last.merchant !== !!this.harborlife);
    }
    // An orthographic pan only translates a static layer. On software WebGL, rasterize
    // the playable area once and composite it behind the live, transparent actors.
    drawCached() {
      const cam = this.camera,
        build = this.build,
        profile = this.quality;
      const cw = cam.right - cam.left,
        ch = cam.top - cam.bottom,
        scale = this.h / ch;
      const sy = cam.matrixWorld.elements[6] * -1;
      const zoom = build ? this.lens.mag : this.game.s.zoom;
      const key = this.surfaceKey,
        design = Art.picket.scenery(this);
      const sector=this.raidCity?.sector || (this.game.caravan&&FrostRidgeline.frame(this.game.caravan));
      // One bake covers all travel and wheel positions. Zoom no longer triggers a
      // multi-megapixel readback while holding the wheel during a fight.
      if (this.needsBackdrop) {
        const c = document.createElement("canvas");
        const extent = build
          ? 0
          : this.game.boarding ? 12.73
          : this.game.vigil ? 22.84
          : this.game.delve
            ? 52
            : this.game.town
              ? 18.14
              : this.game.trail
                ? 23.21
                : 10.86;
        const spare = build ? zoom : zoom / 0.7;
        const width = (sector?.dx??extent) * 2 + cw * spare,
          height = (sector?.dz??extent) * 2 * sy + ch * spare;
        const baseDpi = this.vantage
          ? profile === "fine"
            ? 2.33
            : profile === "fast"
              ? 1.17
              : 1.74
          : build
            ? profile === "fine"
              ? 1.65
              : profile === "fast"
                ? 1
                : 1.35
            : profile === "fine"
              ? 1.54
              : profile === "fast"
                ? 0.75
                : 1.12;
        const dpi =
          profile === "fast"
            ? baseDpi
            : Math.max(baseDpi, Math.min(devicePixelRatio * (this.uiScale || 1), 2));
        const limit = sector||this.game.vigil ? (profile==="fast"?4800000:8900000) : this.game.delve
          ? profile === "fast"
            ? 9000000
            : 17500000
          : this.game.town
            ? 8600000
            : this.game.trail
              ? 11200000
              : 5300000;
        const ppm = Math.min(
          (dpi * scale) / zoom,
          Math.sqrt((profile === "fine" ? limit * 1.68 : limit) / (width * height)),
          (this.gl.capabilities.maxTextureSize - 2) / Math.max(width, height),
        );
        const w = Math.ceil(width * ppm),
          h = Math.ceil(height * ppm);
        const large = cam.clone();
        large.left = -width * 0.5;
        large.right = width * 0.5;
        large.top = height * 0.5;
        large.bottom = -height * 0.5;
        if (!build) {
          large.position.x = sector?.x??0;
          large.position.z = (sector?.z??0)+Art.vespers.view(this.game).run;
        }
        large.updateProjectionMatrix();
        large.updateMatrixWorld();
        const target = new T.WebGLRenderTarget(w, h, { colorSpace: T.SRGBColorSpace });
        target.texture.colorSpace = T.SRGBColorSpace;
        this.scene.background = this.scene.fog.color;
        const dynamic = this.scene.children.filter((o) => o !== this.landscape && !o.isLight && o.visible);
        for (const o of dynamic) o.visible = false;
        this.landscape.visible = true;
        this.gl.shadowMap.needsUpdate = true;
        const oldFar = this.scene.fog.far,
          oldNear = this.scene.fog.near;
        if (!build) {
          this.scene.fog.far = this.game.trail ? 83 : 78;
          if (this.game.trail) this.scene.fog.near = 46;
          if (sector) {
            this.scene.fog.near = 25+sector.dz*.81;
            this.scene.fog.far = this.scene.fog.near+52;
          }
          this.pullBack(large, height * 0.69 - 18);
          if (this.game.delve) {
            large.far = 227;
            large.updateProjectionMatrix();
            this.scene.fog.near = 151;
            this.scene.fog.far = 212;
          }
        }
        const city=this.raidCity || this.vigilCity;
        const rgba = new Uint8Array(w * h * 4);
        let cuts=null;
        this.gl.setRenderTarget(target);
        city?.setRoofs(true);
        try {
          this.gl.render(this.scene, large);
          this.gl.readRenderTargetPixels(target, 0, 0, w, h, rgba);
          if(city){
            // One imprint of the roof IDs, one of the streets below.
            // Later changes to cover only have to repaint the affected tiles.
            const base=new Uint8Array(rgba.length);
            city.setRoofs(false);
            this.gl.shadowMap.needsUpdate=true;
            this.gl.render(this.scene,large);
            this.gl.readRenderTargetPixels(target,0,0,w,h,base);
            cuts=city.capture(rgba,base,w,h,large);
          }
        } finally {
          city?.setRoofs();
          this.gl.setRenderTarget(null);
          target.dispose();
        }
        const glints =
          this.game.town || this.game.raid || this.game.vigil || this.game.boarding || this.game.zone === 3 || this.game.siege || this.game.wreck || this.game.finale
            ? reflections(rgba, w, h)
            : [];
        for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
        this.scene.fog.far = oldFar;
        this.scene.fog.near = oldNear;
        c.width = w;
        c.height = h;
        c.getContext("2d", { alpha: false }).putImageData(
          new ImageData(new Uint8ClampedArray(rgba.buffer), w, h),
          0,
          0,
        );
        for (const o of dynamic) o.visible = true;

        this.surfaces.delete(key);
        const layer = { c, design, width, height, glints, cuts, quality: profile };
        if (this.vantage) {
          layer.crowd = this.crowdSignature;
          layer.merchant = !!this.harborlife;
        }
        this.surfaces.set(key, layer);
        // Bound storage by pixels, not the number of scenes. Small fixed views
        // shouldn't evict a much larger town backdrop after a sightseeing trip.
        let used = 0;
        for (const { c,cuts } of this.surfaces.values()) used += c.width * c.height + (cuts?.pixels || 0);
        for (const [area, entry] of this.surfaces) {
          if (used <= 28500000) break;
          if (area === key || area === -1) continue;
          used -= entry.c.width * entry.c.height + (entry.cuts?.pixels || 0);
          this.surfaces.delete(area);
        }
      }
      const { c, width, height, glints, cuts } = this.surfaces.get(key);
      if (cuts) (this.raidCity||this.vigilCity)?.updateBackdrop(c,cuts,this.t);
      if (c !== this.backdrop) {
        const entry = this.surfaces.get(key);
        this.surfaces.delete(key);
        this.surfaces.set(key, entry);
        c.style.cssText = this.backdrop.style.cssText;
        c.id = "backdrop";
        c.setAttribute("aria-hidden", "true");
        this.backdrop.replaceWith(c);
        this.backdrop = c;
      }
      this.landscape.visible = false;
      this.scene.background = null;
      const x = (this.w - width * scale) / 2 - (build ? this.lens.x * width : this.origin.x-(sector?.x??0)) * scale;
      const y = (this.h + height * scale) / 2 - (build ? this.lens.y * height : (this.origin.z-(sector?.z??0)) * sy) * scale;
      const el = this.backdrop;
      const inSquare =
        !build &&
        this.game.zone !== 3 &&
        !this.game.finale &&
        Math.abs(this.focus.x) + cw * 0.5 < 18.7 &&
        Math.abs(this.focus.z) + ch * 0.89 < 20;
      this.shimmer =
        glints.length && !inSquare
          ? { x, y, sx: (width * scale) / el.width, sy: (height * scale) / el.height, glints }
          : null;
      // Readback rows start at the bottom. Invert only the Y scale of the framebuffer copy.
      el.style.transform =
        "translate3d(" +
        x +
        "px," +
        y +
        "px,0) scale(" +
        (width * scale) / el.width +
        "," +
        (-height * scale) / el.height +
        ")";
      this.gl.shadowMap.needsUpdate = false;
      if (!this.game.town && !this.frozen && this.quality !== "fine") Art.coverage.render(this, cam);
      else this.gl.render(this.scene, cam);
    }
    tide(c) {
      const { x, y, sx, sy, glints } = this.shimmer;
      c.save();
      c.fillStyle = "#afecff";
      for (const [u, v, phase, speed, k] of glints) {
        const px = x + u * sx,
          py = y - v * sy;
        if (px < 0 || px > this.w || py < 0 || py > this.h) continue;
        const t = this.t * speed + phase;
        const wave = Math.sin(t);
        if (wave < 0.4) continue;
        const extent = (3 + k * 7) * sx * wave;
        c.globalAlpha = (wave - 0.4) * 0.56;
        c.fillRect(px - extent * 0.5 + Math.cos(t) * sx, py, extent, Math.min(1.41, 1.13 * sy));
        c.globalAlpha *= 0.42;
        c.fillRect(px - extent * 0.8, py + 1.99 * sy, extent * 0.59, 1);
      }
      c.restore();
    }
    labels(dt) {
      const c = this.ctx,
        g = this.game;
      c.clearRect(0, 0, this.w, this.h);
      if (g.range?.scout) return;
      if (this.shimmer) this.tide(c);
      c.textAlign = "center";
      const label = (text, x, y, color, sz) => {
        c.font = "bold " + sz + "px 'Noto Serif CJK SC',serif";
        c.lineWidth = 3;
        c.strokeStyle = "#111016ee";
        c.strokeText(text, x, y);
        c.fillStyle = color;
        c.fillText(text, x, y);
      };
      if (this.build) {
        if (this.vantage) return;
        const unit = this.h / (this.camera.top * 2);
        for (const [i, p] of Frost.plots.entries()) {
          if (p.need > g.hall) continue;
          const b = g.s.buildings.find((b) => b.site === i);
          const [x, y] = this.project(p),
            active = i === this.selected;
          // The bottom row shares its last pixels with the planning controls.
          // Keep the whole plaque inside its pickable parcel and above them.
          const foot = Math.max(9, this.h - Math.round(y) - 60);
          const w = unit * 3.18,
            h = unit * 2.91;
          c.save();
          c.translate(Math.round(x) + 0.5, Math.round(y) + 0.5);
          if (!b || active) {
            c.strokeStyle = active ? "#ffdb85" : "#efd497ac";
            c.fillStyle = active ? "#f5b74d24" : "#080c1852";
            c.lineWidth = active ? 1.5 : 1;
            c.beginPath();
            c.roundRect(-w, -h, w * 2, h * 2, 4);
            c.fill();
            c.stroke();
            c.lineWidth = 2;
            c.strokeStyle = active ? "#fff3b4" : "#f0c276";
            for (const sx of [-1, 1])
              for (const sy of [-1, 1]) {
                c.beginPath();
                c.moveTo(sx * w * 0.72, sy * h);
                c.lineTo(sx * w, sy * h);
                c.lineTo(sx * w, sy * h * 0.73);
                c.stroke();
              }
          }
          if (!b) {
            const r = Math.min(unit * 1.28, 20, foot);
            c.fillStyle = "#14191adb";
            c.strokeStyle = "#ffd07e";
            c.beginPath();
            c.moveTo(0, -r);
            c.lineTo(r, 0);
            c.lineTo(0, r);
            c.lineTo(-r, 0);
            c.closePath();
            c.fill();
            c.stroke();
            c.strokeStyle = "#ffe6a1";
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(-r * 0.44, 0);
            c.lineTo(r * 0.44, 0);
            c.moveTo(0, -r * 0.44);
            c.lineTo(0, r * 0.44);
            c.stroke();
          } else {
            const name = Frost.plans[b.type].name,
              sz = Frost.clamp(unit * 0.66, 10, 15);
            c.font = "bold " + sz + "px 'Noto Serif CJK SC',serif";
            const m = Math.ceil(c.measureText(name).width),
              r = sz * 0.69;
            const width = m + 3.26 * sz;
            c.translate(0, Math.min(h, foot) - sz * 0.92);
            c.fillStyle = "#0e121aee";
            c.strokeStyle = active ? "#ffe59c" : "#c79b60";
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(-width * 0.5, 0);
            c.lineTo(-width * 0.5 + 6, -sz * 0.82);
            c.lineTo(width * 0.5 - 6, -sz * 0.82);
            c.lineTo(width * 0.5, 0);
            c.lineTo(width * 0.5 - 6, sz * 0.82);
            c.lineTo(-width * 0.5 + 6, sz * 0.82);
            c.closePath();
            c.fill();
            c.stroke();
            c.fillStyle = "#ffebc8";
            c.fillText(name, -sz * 0.78, sz * 0.38);
            c.translate(m * 0.5 + sz * 0.21, 0);
            c.fillStyle = "#513825";
            c.beginPath();
            c.arc(0, 0, r, 0, tau);
            c.fill();
            c.stroke();
            c.fillStyle = "#ffe698";
            c.font = "bold " + sz + "px Georgia,serif";
            c.fillText(b.level, 0, sz * 0.35);
          }
          c.restore();
        }
        return;
      }
      FrostMouseWalk.draw(this);
      if (this.chase) FrostPursuit.pointers(this);
      if (g.siege) FrostFX.barrage.labels(this, label);
      if (g.siege?.relief) FrostFX.relief.labels(this,label);
      if (g.wreck) FrostFX.undertow.labels(this, label);
      if (g.delve) FrostCanalChart.labels(this, label);
      if(g.raid) this.raidFx?.labels(label);
      if(g.vigil) FrostNightmap.labels(this,label);
      if(g.caravan) FrostWaybill.labels(this,label);
      if(g.range) FrostRoamUI.labels(this,label);
      FrostFX.warband.labels(this, label);
      const drawn = g.enemies.length || this.text.length ? FrostPursuit.visors(this) : [];
      const bars = FrostVitality.layout(this, drawn);
      if (g.moot && !g.gale) FrostStreamerArt.paint(this,c,bars,drawn);
      for (const { e, x, y, w } of bars) {
        if (g.practice?.relay && e === FrostRelay.active(g)) {
          const move = FrostThreat.moves[e.tutor].name;
          label(
            g.practice.slow ? move + (e.tutor === 1 ? " · 高架" : " · 平架") : move,
            x,
            y - 8,
            e.wind ? "#fff6cb" : "#ffcf73",
            14,
          );
        }
        if (e.anchor || e.elite)
          label(
            e.anchor
              ? "钟摆"
              : e.legend != null
                ? FrostSpoor.lairs[e.legend].name
                : e.nest != null
                  ? FrostOutlands.denNames[FrostReach.camps[e.nest].zone]
                  : e.hollow != null
                    ? FrostHollows.temper[e.elite]
                    : FrostTrail.affixes[e.elite - 1],
            x,
            y - 5,
            e.anchor ? "#ddbdff" : "#ffcb6c",
            12,
          );
        if (e.knell)
          label(e.bellArmor ? "铃甲" : "甲碎", x, y - 6, e.bellArmor ? "#ffd77a" : "#bcf8df", 13);
        FrostVitality.ribbon(c, g, e, x, y, w);
        if (e.buckler?.hp) {
          const raised = FrostBulwark.ready(e);
          const s = FrostBulwark.styles[e.buckler.zone];
          const row = y + (e.strain || e.breach > 0 ? 8 : 5);
          c.fillStyle = "#10131e";
          c.fillRect(x - w / 2 - 1, row, w + 2, 5);
          c.fillStyle = raised ? "#88edff" : "#5c748e";
          c.fillRect(x - w / 2, row + 1, (w * e.buckler.hp) / s.hp, 3);
          if (raised && !e.elite) label(s.name, x, y - 5, "#b6f4ff", 12);
        }
        if (e.star) FrostFX.starlight.badge(c, x + w / 2 + 19, y + 2, e, g.time);
        if (!e.anchor && (e.strain || e.breach > 0)) {
          c.fillStyle = "#160f0d";
          c.fillRect(x - w / 2 - 1, y + 4, w + 2, 4);
          c.fillStyle = e.breach > 0 ? "#fff7b6" : "#ffac36";
          c.fillRect(
            x - w / 2,
            y + 5,
            w * Math.min(1, e.breach > 0 ? e.breach / (e.knell ? 1.86 : 1.25) : e.strain / FrostImpact.limit(e)),
            2,
          );
        }
        if (g.lock === e || g.sight === e) markBar(c, x, y, w, true);
      }
      if (g.trail) {
        const t = g.trail;
        const pursuit = t.night;
        if (pursuit?.state === "hunt" && Math.hypot(pursuit.x - g.h.x, pursuit.z - g.h.z) < 14) {
          const [x, y] = this.project(pursuit, 3.331);
          label(FrostKnell.regions[g.zone].name, x, y, "#ffbd79", 14);
        }
        for (const r of t.rooms) {
          if (!r.known || r.cleared || t.active !== -1) continue;
          const [x, y] = this.project(
            r,
            r.kind === "vault" || r.kind === "light" || r.kind === "rescue" ? 4 : 2.42,
          );
          if (Math.hypot(r.x - g.h.x, r.z - g.h.z) > 1.5)
            label(
              r.kind === "vault" && !FrostTrail.vaultOpen(t) ? t.lamps<2 ? "封印厅 · " + t.lamps + "/2" : "先击败执铃人" : FrostTrail.kinds[r.kind][0],
              x,
              y,
              r.kind === "vault" ? "#ffe598" : "#c8ffef",
              this.w < 550 ? 12 : 15,
            );
        }
      }
      if (g.practice?.shooting) FrostFX.bank.shooting(this, label);
      else if (g.practice?.range) FrostFX.bank.guide(this, label);
      else this.freight?.userData.labels(label);
      this.dropLabels();
      FrostSightline.update(this);
      const hover = this.underMouse;
      if (hover && hover !== g.lock && hover !== g.sight) {
        const b = bars.find((bar) => bar.e === hover);
        if (b) markBar(c, b.x, b.y, b.w, false);
      }
      if (this.text.length)
        for (const b of bars) drawn.push({ x: b.x, y: b.y + b.bottom, w: b.half, size: b.top + b.bottom });
      const boss = this.text.length && g.enemies.some((e) => e.kind === 2 && e.hp > 0);
      // Reserve the encounter title and the moving parry beat even between
      // enemy attacks. Their visibility must not shuffle a pending hit.
      const margin = boss ? Math.min(148, Math.max(116, 81 + this.h * 0.061)) : 86;
      this.text = this.text.filter((n) => {
        n.t += dt;
        const rise = (n.title ? 0.99 : 0) + n.t * 1.66;
        const [x, base] = this.project(n, this.chase ? 2.4 : 2.4 + rise);
        // In a pitched perspective camera, projecting a rising point at
        // full height also slides it sideways. Rise in screen space from
        // the same point on the wearer's body throughout the hit instead.
        const y = this.chase ? base - Math.min(this.h * 0.158, FrostPursuit.unit(this, n) * rise) : base;
        const pop = 1 + 0.338 * Math.pow(Math.max(0, 1 - n.t / 0.141), 2);
        const size = Math.round(
          (this.pc?.ink ? 1.24 : 1) * pop * (n.crit ? 26 : n.title ? 21 : n.echo ? 15 : 19),
        );
        c.font = "bold " + size + "px 'Noto Serif CJK SC',serif";
        const w = c.measureText(n.s).width * 0.5 + 3;
        const px = x + n.side * (1 + n.t * 0.92) + (n.echo ? 26 : 0);
        const py = y - 16 - Math.sin(n.t * 4.5) * 12;
        const at = FrostVitality.number(this, drawn, px, py, w, size, margin);
        if (!at) return n.t < 0.7;
        drawn.push(at);
        c.globalAlpha = Frost.clamp((0.7 - n.t) * 4, 0, 1);
        label(n.s, at.x, at.y, n.c, size);
        c.globalAlpha = 1;
        return n.t < 0.7;
      });
    }
  };
})();
