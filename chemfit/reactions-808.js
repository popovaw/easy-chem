/* ChemFit: synchronous loader for the expert-reviewed reaction bank (December 2026). */
window.CF_RX_DATA=[];
if(document.readyState==='loading'){
 document.write("<script src=\"./reactions-2026-v2-part1.js\"><\\/script><script src=\"./reactions-2026-v2-part2.js\"><\\/script><script src=\"./reactions-2026-v2-part3.js\"><\\/script><script src=\"./reactions-2026-v2-part4.js\"><\\/script>");
}else{console.error('ChemFit bank must load during HTML parsing');}
