/* ChemFit: synchronous parser-time loader for the approved December 2026 bank. */
window.CF_RX_DATA=[];
if(document.readyState==='loading'){
 document.write('<script src="./reaction-policy.js"></'+'script>');
 for(let i=1;i<=4;i++) document.write('<script src="./reactions-2026-v2-part'+i+'.js"></'+'script>');
}else{console.error('ChemFit bank must load during HTML parsing');}
