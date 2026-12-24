/* The public landing never uses a stale local demo role to choose a destination. */
(()=>{'use strict';const cloud=window.EasyChemCloud;if(!cloud?.configured)return;
let routed=false;cloud.onChange(async()=>{if(routed||!cloud.user||cloud.passwordRecovery||new URLSearchParams(location.search).get('choose')==='1')return;
const owner=cloud.user.id;try{const profile=await cloud.getProfile();if(routed||cloud.user?.id!==owner||!profile)return;routed=true;location.replace('/account/?role='+(profile.role==='teacher'?'teacher':'student')+'#home');}catch(_){/* Keep the public landing accessible. */}});
})();
