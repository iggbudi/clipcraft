import { ref } from 'vue'
export interface AppNotice { id:number; message:string; type:'success'|'error'|'info' }
const notices=ref<AppNotice[]>([]);let nextId=1
export function useNotifications(){function notify(message:unknown,type:AppNotice['type']='info',timeout=5000){const id=nextId++;notices.value.push({id,message:String(message),type});if(timeout>0)setTimeout(()=>dismiss(id),timeout)}function dismiss(id:number){notices.value=notices.value.filter(item=>item.id!==id)}return{notices,notify,dismiss}}
