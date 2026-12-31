# Asset Provenance

## Frost Harbor

The field, action and town comparisons in [the six regions](wild-shores.md) and [the motion gallery](pc-detail.md) are captures of this project's game. The comparison cameras use fixed input, time steps and model exposures. Before and after pairs show different revisions of the same local models. The gear, menus, rehearsal table, order receipts and borough previews in the [offline guide](desktop-guide.md) come from isolated desktop playthroughs. The PC motion clips use the live renderer. Sound where present comes from the project's own game effects. The order film uses the sound effect graph with the music level at zero. No third-party gameplay recordings or retail game models are included.

The three new journal panels in `leaves-journey.webp` are an original 1024 × 1536 ImageGen triptych, with a hart crossing a stone bridge, a furnished harbor home and a hunt near the cape. These remain in the book. The outdoor world, interiors and battles are rendered in real time.

The six 1392 × 783 `reach-*.webp` landscape thumbnails and the three 752 × 940 `storm-*.webp` guardian portraits come from the project's own real-time renderer. Exploration, the mobile camp, saddle, skiff, river, trail markings, courier animals, day cycle, terrain, weather effects and structure fronts are assembled from original geometry and materials. The metal, earthenware and stitching ornaments are projected onto their own meshes. Designs are bounded color indices stored in the player's save.

The lodge structure, furniture, animated fire and room decorations come from the local models in `lodge-kit.js`, `furnishings.js` and `lodge-display.js`. The suit on the plinth uses the player's fitted model. The chart uses known locations in the player's save. The new weather, surfaces, steps and combat cues are synthesized locally.

The seven local WebP illustrations for the 2.5 hunt were generated for this project using ImageGen. `hunting-grounds.webp` and `hunting-arts.webp` are 1254 × 1254 sheets for three landscape crops and sixteen square icons. `hunting-chart.webp` is a 1448 × 1086 illustration used behind the route controls. `wind-letter.webp` is a 1024 × 1536 portrait plate. `skyway-0.webp` through `skyway-2.webp` are 2172 × 724 panoramas in the falcon routes. Labels, paths, timers, rings, player markings and collision tests run in the game.

The flags, cloth, pennants, coast, giant ray, falcons, lamp sockets and flame effects use original in-project geometry, painted or procedural surfaces, and skeletons. The chase figure reuses the player's rig with a separate presentation material. The hunt effects are synthesised locally. The [capture notes](hunt-pc.md) distinguish rendered footage, interface screenshots and test setups. The movie and animated WebP files in the documentation are excluded from the game package.

The warehouse gables, foundry stacks, bell towers, lancets and submerged doors come from the original meshes in `js/frost/belfries.js`. They reuse the project's existing masonry and ashlar atlases. The ground relief in `flagstones.js`, sky haze in `woodline.js` and the rain in `paving.js` use local geometry, seeded paths or shaders. They require no downloaded textures.


The empty armory chapel in `assets/frost/vestry.webp` is an original generated illustration for the equipment inspector, encoded to WebP at 1254 × 1254. All armour, characters, weapons and the two-material inlaid stone dial are runtime geometry. The dial is built in `js/frost/dais.js`.

The twelve rescuable travellers and four obstacles in `assets/frost/escorts.webp` are a local capture of the walking town rigs, trade kits from `scripts/frost-packs.js` and obstacles in `scripts/render-frost-escorts.js`. The 3264 × 3584 atlas has sixteen columns. Twelve rows hold 192 human poses, followed by two rows with 32 views of freight. Rebuild with `npm run art:frost:escorts`. Each shot uses the street gait, the actual wrist socket and a counter-rotating lantern.

The aged landing, tidal arch, lighthouse foundations, glacial shelves and loose ice are original meshes built in `landing.js`, `obelisk.js` and `calving.js`. The ice and the wake use the same generated wave data. Mountain folds in `fjord.js` are computed from neighboring points on each ridge. No network texture or environment map is needed.

The expedition cast, equipment and enemies in `assets/frost/troupe0.webp` through `troupe5.webp` come from the authored meshes and poses in `scripts/frost-troupe/`. Run `npm run art:frost:troupe` to produce those files and the matching placement data in `js/frost/pilgrims.js` with the local depth renderer. The four earlier sheets `knights.png`, `company.png`, `companions.png` and `foes.png` are retained as historical source art and excluded from the shipped desktop manifest.

The six transparent portraits in `assets/frost/sentry-0.webp` through `sentry-2.webp` and `assets/frost/invader-0.webp` through `invader-2.webp` were rendered from this project's original game meshes. Rebuild with `node tests/frost/sentry-portraits.js --source --write` and `node tests/frost/invader-portraits.js --source --write`. The real-time defense of the South Quay uses articulated soldiers, shells, banners, arrows, procedural particle effects and the existing city parcels. Physical impact and warning sounds are synthesized at runtime through the effects bus.

The winter triptych in `assets/frost/winter.webp` is an original generated illustration, encoded as one 1881 by 836 WebP plate. Each chapter displays a static detail. The carts, escorts, woven awards, siege and harbor in gameplay use the game's own Three.js models and physical animation. The convoy sounds are nonmusical Web Audio transients generated at impact, repair and delivery.

The Mirror Hall illustration in `assets/frost/prism.webp` is an original generated plate for the three duels. Geometry, lighting, insignia, projected marks, keepsakes, attack sounds and reflections come from the game's own code. `npm run art:frost:hud` draws the metal settings and leather in `palladium.webp` and `charhide.webp` from deterministic procedural surfaces.

The chapter paintings in `assets/frost/threshold.webp` are an original generated triptych for this game. The forest, foundry and mirror court occupy three equal strips of a 1024 × 1536 canvas. The loader and the arena buttons share the same WebP. The figures in front of them at the gate are live opponent rigs.

The offshore pier panorama in `assets/frost/dawn.webp` is an original generated backdrop. The rotating character, cape, weapons, stage and brazier are separate live Three.js objects. `scripts/frost-textures.js` uses Sharp at build time to change the storage format of the project's PNG sheets for the standalone browser edition. It does not download or create artwork.

The resource icons and panel inlays are original inline SVG symbols in `index.html`. Building and boss miniatures are rendered from the game models on demand.

The original compass on the application icon is in `build/frost.svg`. Run `npm run build:frost:icon` to render `build/frost.ico` and `assets/frost/compass.png` from it.

The wolves' coats, feather barbs, horn rings and hide grain are original procedural materials. The renderer packs four seeded height fields into a single mipmapped texture. No network fetch or third-party texture is involved.

The 3072 × 2176 transparent atlas in `assets/frost/quarry.png` is rendered entirely from the original wolf, automaton, owl and crab models. `npm run build:frost:quarry` bakes 64 poses and checks the opaque bounds and coverage in each cell. The expedition and bounty screens use the same atlas.

The 1920 × 2688 transparent atlas in `assets/frost/fittings.png` is rendered from the game's twelve 3D fittings. Run `npm run build:frost:items` to regenerate the 560 thumbnails for the seven weapons and three designs per other slot, four base tiers, seven additional dye schemes and three tidal colors. The workbench uses Playwright and the same WebGL equipment meshes as the player. Socket contents and upgrade markers are drawn separately.

The belt charm atlas `assets/frost/reliquary.png` (896 × 1120) comes from the same workbench and includes 20 renditions of the four in-game articulated relics. Rebuild it with `npm run build:frost:relics`. Each image has its own clear alpha border. The 3840 × 4096 sheet in `assets/frost/sentries.png` is rendered from the game's own melee, caster, boss and coastal rigs with `npm run build:frost:sentries`. It contains 160 movement, attack, recoil and defeat poses. The route editor samples the four existing expedition backgrounds into smaller canvases.

The software WebGL fallback can display `assets/frost/harbor-dusk.webp` (5540 × 2609), an orthographic lighting pass generated from the actual starting harbor by `npm run build:frost:harbor`. The generated `js/frost/harbor-pass.js` includes its projection, layout signature and water sampling mask. Regenerate both after changing the starting harbor geometry, its lights, or the glint sampler.

The remaining local PNGs in `assets/frost` are original artwork generated for this project using OpenAI ImageGen. All source images remain at their original resolution. The game reads regions of the atlases at runtime.

| File | Dimensions | Use |
|---|---|---|
| `ferrule.png` | 1536 × 1024 | Six original surface textures for ground steel, hammered bronze, verdigris, leather, cloth and ivory. The shader derives local variation in colour and surface normals. |
| `flags.png` | 1254 × 1254 | Original stone paving for the flooded borough. Its relief, waterline and wear are rendered on the 3D geometry. |
| `ashlar.png` | 1254 × 1254 | Original blockwork texture for walls, bridges and arches. |
| `lintel.png` | 1536 × 1024 | Original architectural atlas of a customs hall, a pumping station and a lantern chapel. Three floor mosaics and three portal reliefs mapped onto the corresponding courts. |
| `underport.png` | 1942 × 809 | Original painting of the flooded harbor beneath the city, for the descent map. |
| `drowned.png` | 1536 × 1024 | Original key art of a bell-crowned octopus on the convoy distress panel. |
| `gundeck.png` | 1254 × 1254 | Original overhead plank material with a bronze compass inlay, mapped to the stranded convoy ship. Rain, pooling water and reflections use a real-time shader. |
| `undertow.png` | 1254 × 1254 | Four original surface swatches for deep-sea enemies, weighted arms, scales, nacre and chased bronze. |
| `sealanes.png` | 1536 × 1024 | Original painted trade chart with four partner ports and the central harbor. Live route lines, ships, weather, manifests and distress markers are drawn by the game. |
| `atlas.png` | 1586 × 992 | Illustrated six-port chart with separate interactive pins |
| `return.png` | 1672 × 941 | Homecoming illustration for the epilogue |
| `wardens.png` | 1536 × 1024 | Six original portraits for named neighbors in the city and streets |
| `embers.png` | 1448 × 1086 | Twelve original soul seal icons arranged in four columns by material and three rows by combat role. The equipment models, ranks, ribbons and effects are built from local geometry. |
| `astrolabe.png` | 1254 × 1254 | Brass plate under the star lattice. Socket badges, traces and inlaid stones are live SVG and CSS. |
| `blueprints.png` | 896 × 896 | The construction palette is rendered directly from sixteen original game models by `npm run build:frost:borough`. |
| `orchard.png` | 1254 × 1254 | Original alpha cards for flowering cherry boughs, maple leaves, roses and wheat. Seasonal tint, growth and planting are calculated at runtime. |
| `commons.png` | 1536 × 1024 | Six original outdoor surfaces for the south district. Road markings, paving edges, wheat and raised embankments use procedural meshes. |
| `reef.png` | 1254 × 1254 | A 2 × 2 material atlas for hard cuticle, nacre, engraved brass and ship planks. The game projects it on the animated models in their local coordinates. |
| `breakers.png` | 1536 × 1024 | Siege chapter key art of a shipwreck on a king crab. The actual battlements, wreck and enemies are separate animated 3D meshes. |
| `watch.png` | 1536 × 1024 | Original guild painting with three volunteer captains for the civic patrols |
| `wares.png` | 1774 × 887 | Eight original item portraits for market, household and wharf inventories |
| `armory.png` | 1448 × 1086 | Generic illustrations for manufacturing plans and empty categories |
| `icons.png` | 1254 × 1254 | Portrait, skills, gear and interface icons |
| `path.png`, `mine.png`, `stars.png` | 1983 × 793 each | Woodland pass, foundry and observatory backgrounds |
| `troupe0.webp` through `troupe5.webp` | 6 sheets, up to 4096 × 4096 | Original fitted 3D characters rendered as 1,210 alpha poses. The 994 earlier samples retain their source geometry and anchors. The new sheet adds 216 transitions between approach and engagement across six party members and six armed rivals. Each moving rig has 24 run poses and 30 attack poses. Hit reactions have 11 poses, blocks have 9 and falls have 22 where applicable. Five extra transition poses for each of the six armed opponents connect a finishing hit to the fall without resetting the grip. Each also has one recovery pose for returning to idle after a lighter blow. |
| `colors.png` | 1774 × 887 | The four company banners and four route materials |
| `masonry.png` | 1536 × 1024 | Wood, stucco, stone, tile, rock and metal |
| `biomes.png` | 1254 × 1254 | Paving, woodland, lava and ice |
| `sprigs.png` | 1254 × 1254 | Foliage and snow-covered branches with alpha |
| `strait.png` | 1983 × 793 | Moonlit strait, ship, beacon and walkable platform |
| `drakes.png` | 1536 × 1024 | Six flight and attack poses for the 2D strait with alpha |
| `forgework.png` | 1254 × 1254 | Scales, wing membrane, ornamental engraving and mail |

The meshes, character rigs, lighting, water, heraldry and visual effects are authored in `js/frost`. The local Three.js 0.180.0 library is distributed under the MIT notice in `vendor/three.LICENSE.txt`. That notice is also embedded in the portable HTML. No commercial game models, logos, characters or game maps are required.

The original music is synthesized by `scripts/score-frost.py` from note sequences, oscillator partials, filtered noise, envelopes and stereo convolution. No sample library is required. To regenerate only the score, run `python3 scripts/score-frost.py` with NumPy, SciPy and an FFmpeg installation that includes libmp3lame. Ordinary builds use the four checked-in MP3 files. The game also generates weapon, ward, creature and interface sounds with Web Audio.

| Track | Title | Location |
|---|---|---|
| `harbor.mp3` | 霜港长明 | Harbor and sightseeing |
| `expedition.mp3` | 星帆与桨 | Side expedition theater |
| `ruins.mp3` | 穿越永夜 | Three main dungeons |
| `storm.mp3` | 覆潮 | Dragon encounter |

## Classic inventory

The older manifest and source packs below are outside the Frost Harbor web distribution.

`assets/provenance.json` is the machine-checked inventory for verified third-party source packs, selected generated runtime art, and explicitly unresolved third-party source material.

The nine chart icons in `assets/frost/waystones.webp` are an original generated sheet encoded as local WebP. They cover the landing, light, tower, shackles, spring, cache, both gate states and pursuer. Their brass surrounds and the live route lines in `waystones.js` are rendered separately. The chart screenshots capture PC play with the normal mouse and keyboard.

The night crossing triple panel in `assets/frost/knell.webp` is an original generated painting for choosing a contract in the voyage atlas. The individual pursuers, fluted handbells with moving clappers, regional axes, headpieces and gilded wave markings use authored geometry and shaders in `knell-art.js`, `belfry.js` and `bell-wake.js`. The bronze sounds are procedural impact effects. The earned east pier rack in `carillon.js` reuses the same castings. The pier and grove images are in-engine captures using the normal street photograph and combat freeze controls. The field plate, sea plate and visor comparisons in the gallery use the playable character rig and equipment meshes, posed by the quay code under the equipment room lights.

## Policy

- Third-party source packs retain their original local license file and a SHA-256 checksum.
- Raw archives and extracted source packs are kept for reproducibility but excluded from Electron packages.
- Runtime-generated catalogs and sprite layers record their generator and inputs.
- Unknown third-party provenance is recorded explicitly; it must not be silently treated as licensed or generated content.
- `npm run verify:assets` fails when declared paths disappear, license/archive checksums change, or a licensed top-level pack is omitted from the manifest.

## Current exception

`assets/isokennynl` has no colocated license or source metadata. It is retained as source-only and excluded from packaged builds until its origin is resolved or the files are removed in a reviewed change.

The repository-level license is also unresolved: `package.json` declares ISC while `README.md` says MIT and no root license file exists. Project-owned branding, character, and custom-source rights must be documented after that legal choice is made.
