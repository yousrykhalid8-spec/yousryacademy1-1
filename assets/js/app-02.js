window.ysrLpTab = function(i){
  var root=document.getElementById('ysr-lp'); if(!root) return;
  if(i===1){ if(typeof openAuthModal==='function'){ openAuthModal('signup'); } return; }
  root.classList.remove('signup');
  var b=root.querySelectorAll('.lp-tabs button'); b[0].classList.add('on'); b[1].classList.remove('on');
};
