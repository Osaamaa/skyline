import "./globals.css"
export const metadata={title:"SKYLINE • Port Aurora", description:"Swing through Port Aurora, rescue civilians and fight crime. A 3D solo and online co-op game.",icons:{icon:"/favicon.svg"}}
export const viewport={width:"device-width",initialScale:1,maximumScale:1,userScalable:false,viewportFit:"cover"}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
