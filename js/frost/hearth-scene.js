"use strict";
// The visitor stands on the existing floor. The separate conversation
// camera is always in front of the seat and never moves the walking body.
Art.hearthScene = (() => {
  const {sin,cos,max,min,atan2,hypot,exp,PI}=Math;
  const clamp=(v,a,b)=>min(b,max(a,v));
  const ease=t=>{const v=clamp(t,0,1);return v*v*(3-2*v);};
  function welcome(u,who,seat){
    if(u.guest)Art.release(u.guest.body);
    u.guest=null;
    u.seat=null;
    u.shadow=u.dirty=true;
    if(!seat||!who)return;
    const body=Art.hearthGuest.create(who.id,u.t.c,seat.kind);
    body.position.set(seat.x,0,seat.z);
    const angle=seat.r*PI*.5;
    body.rotation.y=angle;
    u.scene.add(body);
    const eye=body.userData.eye||{x:0,y:1.245,z:.071};
    const co=cos(angle),si=sin(angle);
    const at=(x,y,z)=>new Art.T.Vector3(seat.x+co*x+si*z,y,seat.z+co*z-si*x);
    const pupil=at(eye.x,eye.y,eye.z);
    const close=at(.12,eye.y+.048,.94);
    const center=at(eye.x,eye.y-.147,eye.z);
    u.guest={body,pupil,co,si,close,center,age:0,last:u.time,yaw:0,pitch:0,
       speech:null,contact:0,shade:0,expression:0,velocity:0,vowel:0,voice:0,pause:0};
    u.seat=seat;
    body.userData.pose(0,0,0,0,0,0);
  }
  // Broad lip cues for the Mandarin lines. A closed onset comes before
  // the vowel. Unclassified syllables use the neutral shape. All motion
  // is driven by the existing punctuation and syllable clock.
  const rounded =
    "拨脖不布步抽出初楚吹春唇从寸错丢动咚东懂冬都读度对队顿多舵朵幅芙府扶工拱供够钩故箍过果红" +
    "后候户回会火货或伙就旧居苣觉空口苦扩留楼路炉旅录露绿轮洛落罗莫摸墨缪木挪破谱求去区曲缺雀" +
    "却群入如芮手首收守兽书束署树水税说送松苏碎隼索所通铜桶同头图途推褪驮我沃屋雾无五舞武伍物" +
    "乌修袖绣许需雪巡用有釉右又预雨于与榆鱼越约月运钟中胄舟住柱株烛桌总走足最嘴座做坐作昨左";
  const spread =
    "挨矮摆白拜百北背辈杯壁币必比闭鼻边变别兵才采材踩彩裁拆带待黛第底堤低邸蒂点碟定钉绯菲费改" +
    "给还海孩黑记级几己计吉积急家加夹甲架见建件尖剪间街结接截节借进今金近巾劲经景井惊开来里离" +
    "利莉立力连林邻铃零菱领岭卖买没每梅枚米蜜弥面名明耐你妮泥年宁牌拍排派陪匹苹起契旗齐器气前" +
    "茜浅亲琴清轻晴情请塞晒谁太台抬题梯提屉蹄天添贴听厅停亭外未尾为薇桅围西喜系惜细吸习下先线" +
    "闲嫌弦卸歇写新信心行醒兴星一已驿以议椅伊意艺衣隐印缨应在再载";
  const pressed =
    "把吧爸芭摆白拜百半搬班帮报抱薄北背辈杯本壁币必比闭鼻边变别兵拨脖不布步码妈吗卖买慢满么没" +
    "每梅枚门们米蜜弥面苗名明莫摸墨缪木怕牌拍排派盘盼旁抛跑陪碰篷匹苹破谱";
  function say(u, text, hello = false) {
    if (!u.guest) return;
    const g = u.guest;
    if (hello) g.contact = u.time;
    let length = 0;
    const intervals = [],
      rests = [];
    for (const ch of text) {
      const start = length;
      if ("，。、？！…　·".includes(ch)) {
        if (intervals.length && intervals[intervals.length - 1].end === length) rests.push(length);
        length += 0.38;
      } else {
        length += 0.121 + (ch.charCodeAt(0) % 7) * 0.011;
        const shape = rounded.includes(ch) ? 1 : spread.includes(ch) ? -1 : 0;
        const height =
          (0.51 + (ch.charCodeAt(0) % 12) * 0.04) *
          (0.841 + 0.159 * ease((length - start - 0.121) / 0.066)) *
          (shape > 0 ? 0.867 : shape < 0 ? 0.952 : 1);
        intervals.push({ start, end: length, height, shape, pressed: pressed.includes(ch) });
      }
    }
    // A visitor can turn the page halfway through an open vowel.
    // Carry that exact mouth and head pose into the silent lead-in.
    g.speech = {
      start: u.time + 0.15,
      intervals,
      rests,
      end: u.time + 0.15 + length,
      voice: g.voice || 0,
      vowel: g.vowel || 0,
      pause: g.pause || 0,
    };
  }
  function camera(u,cam,w,h,photo){
    const g=u.guest;
    if(!u.dialogue||!g){
      if(cam.view?.enabled)cam.clearViewOffset();
      return;
    }
    cam.position.copy(g.close);
    cam.lookAt(g.center);
    cam.fov=51;
    // Preserve the lens direction in wide windows. During the conversation
    // frame the speaker to the left. Photographs use a centred view.
    if(photo||u.portrait){
      if(cam.view?.enabled)cam.clearViewOffset();
    }else cam.setViewOffset(w,h,.212*w,0,w,h);
  }
  function mouth(g, t) {
    const line = g.speech;
    if (!line || t < line.start || t >= line.end) return 0;
    const at = t - line.start,
      notes = line.intervals;
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i];
      if (at < note.start) return 0;
      if (at >= note.end) continue;
      const last = notes[i - 1],
        next = notes[i + 1];
      const linked = last?.end === note.start,
        carry = next?.start === note.end;
      const phase = (at - note.start) / (note.end - note.start);
      // Neighbouring vowels share an exact boundary pose. Leave a true
      // closure before a bilabial and a short quiet breath on punctuation.
      const before = linked && !note.pressed ? 0.362 * min(last.height, note.height) : 0;
      const after = carry && !next.pressed ? 0.362 * min(next.height, note.height) : 0;
      const peak = note.pressed ? 0.531 : 0.489;
      const delay = note.pressed ? 0.056 : 0;
      const open =
        phase < peak
          ? before + (note.height - before) * ease((phase - delay) / (peak - delay))
          : note.height + (after - note.height) * ease((phase - peak) / (1 - peak));
      const left = linked ? (last.shape + note.shape) * 0.5 : 0;
      const right = carry ? (next.shape + note.shape) * 0.5 : 0;
      g.vowel =
        phase < 0.5
          ? left + (note.shape - left) * ease(phase * 2)
          : note.shape + (right - note.shape) * ease(phase * 2 - 1);
      return open;
    }
    return 0;
  }
  // The speaker starts to settle just before a pause. Let the eyes,
  // chest and hand agree on that beat, even when a frame was skipped.
  function breathe(line, t) {
    const at = t - line.start;
    let inhale = 0;
    for (const rest of line.rests) {
      const age = at - rest;
      if (age < -0.207) break;
      if (age < 0.411) inhale += (1 - inhale) * ease((age + 0.207) / 0.263) * ease((0.411 - age) / 0.367);
    }
    return inhale;
  }
  function pose(u, active, cam) {
    const g = u.guest;
    if (!g) return;
    const dt = clamp(u.time - g.last, 0, 0.2);
    g.last = u.time;
    const dx = cam.position.x - g.pupil.x,
      dz = cam.position.z - g.pupil.z;
    const r = hypot(dx, dz);
    const yaw = atan2(g.co * dx - g.si * dz, g.si * dx + g.co * dz);
    const pitch = atan2(cam.position.y - g.pupil.y, r);
    const focus = u.dialogue ? 1 : ease((2.17 - Math.abs(yaw)) / 0.96) * ease((5.5 - r) / 2.25);
    const lead = active ? 1 - exp(-dt * 6.41) : 1;
    g.yaw += (focus * clamp(yaw, -1.1, 1.1) - g.yaw) * lead;
    g.pitch += (focus * clamp(pitch, -0.5, 0.5) - g.pitch) * lead;
    const age = u.time - g.contact;
    const greet = active ? focus * ease((age - 0.17) / 0.49) * ease((1.99 - age) / 0.848) : 0;
    // Speech controls the jaw syllable by syllable. A separate damped
    // envelope keeps the shoulders flowing across punctuation and turns.
    const line = g.speech;
    const performing = active && u.dialogue && line;
    const fade = performing ? ease((line.start - u.time - 0.036) / 0.114) : 0;
    g.vowel = fade ? line.vowel * fade : 0;
    g.voice = fade ? line.voice * fade : performing ? mouth(g, u.time) : 0;
    g.pause = fade ? line.pause * fade : performing ? breathe(line, u.time) : 0;
    const drive = performing
      ? ease((u.time - line.start + 0.124) / 0.28) * ease((line.end - u.time) / 0.31) * (1 - 0.418 * g.pause)
      : 0;
    const a = g.expression - drive,
      b = g.velocity + 18 * a,
      d = exp(-18 * dt);
    g.expression = active ? drive + (a + b * dt) * d : 0;
    g.velocity = active ? (g.velocity - 18 * b * dt) * d : 0;
    g.body.userData.pose(
      active ? u.time : 0,
      g.yaw,
      g.pitch,
      g.voice,
      greet,
      clamp(g.expression, 0, 1),
      g.vowel,
      g.pause,
    );
    if (u.time - g.shade >= 0.117) {
      g.shade = u.time;
      u.shadow = true;
    }
  }
  return {welcome,camera,pose,say};
})();
