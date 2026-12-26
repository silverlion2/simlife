"use strict";
// All captions below come from validated numbers and fixed local strings.
// No file names, player-entered text or arbitrary imported HTML are shown.
const FrostArchives=(()=>{
  const zero=n=>String(n).padStart(2,"0");
  function when(t){
    const at=new Date(t);
    if(!Number.isFinite(t)||!Number.isFinite(+at)||t<1000)return "时间未记录";
    return at.getFullYear()+"."+zero(at.getMonth()+1)+"."+zero(at.getDate())+
      "　"+zero(at.getHours())+":"+zero(at.getMinutes());
  }
  function details(data,label) {
    const rows=[
      "建筑 "+data.buildings.length+" 栋",
      "小队 Lv."+data.party+(data.company?.itinerary?" · 路书 "+data.company.itinerary.legs.length+" 段":""),
      "装备 "+(data.bag.length+data.equip.length+data.kits.chest.length)+" 件",
    ];
    const journey=FrostFieldbook.progress(data);
    return `<section class="save-detail">
    <h3>${label}　Lv.${data.level}<time>${when(data.time)}</time></h3>
    <p>${rows.join("　·　")}</p>
    <small>归航 ${journey}/16　·　灯塔 Lv.${data.tide.tower}　·　潮刃 Lv.${data.tide.crest}　·　解缚 ${FrostCanto.total(data)} 次</small>
    <small>海龙讨伐 ${data.tide.kills} 次　·　潮晶 ${data.tide.glass}　·　龙鳞 ${data.tide.scales}</small>
    </section>`;
  }
  function history(rows,manual,blocked,ui) {
    const {title,btn}=ui;
    const row=item=>{
      const {data,label,index,at}=item;
      const n=FrostFieldbook.progress(data);
      return `<section class="copy-row ${index===FrostRecords.manual?"pin":""}">
        <div><b>${label}</b><time>${when(at)}</time></div>
        <div><b>Lv.${data.level}　·　归航 ${n}/16</b><small>${data.buildings.length} 栋建筑　小队 Lv.${data.party}　解缚 ${FrostCanto.total(data)} 次</small></div>
        ${btn("inspectCopy:"+index,"查看","",false)}
      </section>`;
    };
    title("本机备份",`<section class="file-history">
      <p>推进主线或连续游玩约 15 分钟时备份，保留最近三份。手动备份会单独保留，直到下次亲自替换。</p>
      ${rows.length?rows.map(row).join(""):'<div class="copy-empty">暂无备份。可以先为这座港城保留一份。</div>'}
      <div id="fileHint" role="status"></div>
      <div class="pair">${btn("backups","返回存档管理") +btn("copyNow",manual?"更新手动备份":"保留手动备份","primary",blocked)}</div>
      </section>`,true);
  }
  function warning(corrupt,storage,full) {
    const text=corrupt ? "本机旧档无法读取，已保留原文件。临时角色不会覆盖它。请从本机备份或导出文件恢复。"
      :storage?"本机存储不可用。离开前请导出当前进度。"
      :full?"主存档已保存，额外备份未写入。请导出文件并检查本机空间。":"";
    return text?`<p class="save-fault" role="alert">${text}</p>`:"";
  }
  return {history,details,warning,when};
})();
