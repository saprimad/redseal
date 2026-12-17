export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.REDSEAL_NOTIFICATION_TO){
  const {getService}=await import('./lib/runtime.mjs')
  await getService()
 }
}
