const letters:Record<string,string>={KeyG:'car',Space:'jump',KeyE:'rescue',Enter:'rescue',NumpadEnter:'rescue',ShiftLeft:'swing',ShiftRight:'swing',KeyR:'swing',Period:'web',KeyC:'web',Numpad2:'web',Slash:'attack',KeyF:'attack',Numpad1:'attack',Backspace:'power',KeyQ:'power',Numpad3:'power',Comma:'dodge',KeyZ:'dodge',Numpad0:'dodge'}
export const command=(code:string)=>letters[code]
export const isMotion=(key:string)=>key.startsWith('Arrow')||['KeyW','KeyA','KeyS','KeyD','PageUp','PageDown','Home'].includes(key)
export function axes(keys:Set<string>){
 const k=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
 return {x:k('ArrowRight','KeyD')-k('ArrowLeft','KeyA'),z:k('ArrowUp','KeyW')-k('ArrowDown','KeyS')}
}
