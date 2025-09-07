async function post(url, payload){
  const res = await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const data = await res.json();
  if(!res.ok) throw new Error(data.error||'Fehler');
  return data;
}
const loginForm = document.getElementById('loginForm');
if (loginForm){
  loginForm.onsubmit = async (e)=>{
    e.preventDefault();
    try{
      const fd = new FormData(loginForm);
      const data = await post('/api/login',{email:fd.get('email'),password:fd.get('password')});
      localStorage.setItem('auth','1');
      location.href='/';
    }catch(err){ alert(err.message); }
  };
}
const regForm = document.getElementById('regForm');
if (regForm){
  regForm.onsubmit = async (e)=>{
    e.preventDefault();
    try{
      const fd = new FormData(regForm);
      await post('/api/register',{email:fd.get('email'),password:fd.get('password')});
      alert('Account erstellt! Bitte einloggen.');
      location.href='/login.html';
    }catch(err){ alert(err.message); }
  };
}
