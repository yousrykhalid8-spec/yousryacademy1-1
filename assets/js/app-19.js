(function(){
  function u(){ try { return window.currentUser || null; } catch(e){ return null; } }
  function initial(n){ n=String(n||'م').trim(); return n ? n.charAt(0) : 'م'; }
  function paint(){
    var x=u(); var name=(x&&x.name)||'طالب';
    var ini=initial(name);
    var a=document.getElementById('ysr-avatar-initial'); if(a) a.textContent=ini;
    var b=document.getElementById('ysr-account-avatar'); if(b) b.textContent=ini;
    var n1=document.getElementById('ysr-account-name'); if(n1) n1.textContent=name;
    var ph=document.getElementById('ysr-account-phone'); if(ph) ph.textContent=(x&&(x.phone||x.email))||'—';
    var inp=document.getElementById('ysr-account-name-input'); if(inp && !inp.dataset.touched) inp.value=name;
  }
  window.ysrOpenAccount=function(){
    paint();
    var m=document.getElementById('ysr-account-modal'); if(m){ m.classList.remove('hidden'); m.classList.add('flex'); }
  };
  window.ysrCloseAccount=function(){
    var m=document.getElementById('ysr-account-modal'); if(m){ m.classList.add('hidden'); m.classList.remove('flex'); }
  };
  window.ysrSaveAccountName=async function(){
    var inp=document.getElementById('ysr-account-name-input');
    var name=String((inp&&inp.value)||'').trim();
    if(name.length<2){ try{ showToast('الاسم قصير جدًا','⚠️'); }catch(e){} return; }
    try{
      if(window.currentUser) window.currentUser.name=name;
      try{ var s=JSON.parse(localStorage.getItem('yousry_academy_session_v4')||'{}'); s.name=name; localStorage.setItem('yousry_academy_session_v4',JSON.stringify(s)); }catch(e){}
      var api=window.__ysrApi, uid=(window.currentUser&&(window.currentUser.uid||window.currentUser.email))||'';
      if(api&&api.update&&uid) await api.update(api.ref(api.db,'users/'+uid),{name:name});
      var hn=document.getElementById('header-user-name'); if(hn) hn.textContent=name;
      paint();
      try{ showToast('الاسم اتحدّث','✅'); }catch(e){}
      window.ysrCloseAccount();
    }catch(e){ try{ showToast('مش قادر أحفظ الاسم','⚠️'); }catch(x){} }
  };
  document.addEventListener('DOMContentLoaded',function(){ setTimeout(paint,1500); });
  window.ysrAccountPaint=paint;
})();
