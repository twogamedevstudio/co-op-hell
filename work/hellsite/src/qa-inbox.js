(() => {
  'use strict';
  let button, message, report, link, choosing=false, status='';

  function show(){
    button.textContent=link?'파일 연결 해제':'파일 연결';
    button.title=link?link.file.name:'이번 창에서 새 JSON 한 개에 모든 검수 내용을 자동 저장합니다.';
    button.disabled=choosing||!!link?.writing;
    message.textContent=status;
  }

  async function changed(){
    if(!link)return;
    const current=link;
    current.dirty=true;
    if(current.writing)return current.writing;
    current.writing=save(current);
    show();
    await current.writing;
    current.writing=null;
    show();
  }

  async function save(current){
    status='파일 저장 중…';
    try{
      while(current.dirty){
        current.dirty=false;
        const prior=await current.file.getFile();
        // An editor or a second playtest window may have changed this handoff.
        if(current.previous===null?prior.size!==0:await prior.text()!==current.previous){
          status='기존 파일 보호 · 새 이름으로 연결하세요';
          link=null;
          return;
        }
        const data=JSON.stringify(report(),null,2);
        const writer=await current.file.createWritable();
        await writer.write(data);
        await writer.close();
        current.previous=data;
      }
      status='파일 저장됨';
    }catch{
      link=null;
      status='파일 저장 실패 · JSON으로 내보내세요';
    }
  }

  async function toggle(){
    if(link){
      link=null;
      status='연결 해제됨';
      show();
      return;
    }
    choosing=true;
    status='';
    show();
    try{
      const file=await window.showSaveFilePicker({
        suggestedName:'CoopHell-QA-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json',
        types:[{description:'미니게임 QA',accept:{'application/json':['.json']}}],
        excludeAcceptAllOption:true
      });
      link={file,previous:null};
      await changed();
    }catch(error){
      if(error.name!=='AbortError')status='연결 실패 · JSON으로 내보내세요';
    }finally{
      choosing=false;
      show();
    }
  }

  function mount(container,getReport){
    if(!window.showSaveFilePicker){container.hidden=true;return;}
    report=getReport;
    button=document.createElement('button');
    button.type='button';
    button.onclick=toggle;
    message=document.createElement('small');
    message.setAttribute('role','status');
    container.replaceChildren(button,message);
    show();
  }

  window.HellQAInbox=Object.freeze({mount,changed});
})();
