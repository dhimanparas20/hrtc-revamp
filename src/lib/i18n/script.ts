export const LANG_KEY = "pahadi-lang";

/** Pages are sent in English. This hides one until it is in Hindi, so the wrong language never flashes up. */
export const LANGUAGE_SCRIPT = `try{if(localStorage.getItem("${LANG_KEY}")==="hi"&&!location.pathname.startsWith("/admin")){var d=document.documentElement;d.lang="hi";d.dataset.wait="";setTimeout(function(){delete d.dataset.wait},3000)}}catch(e){}`;
