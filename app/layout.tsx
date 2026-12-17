import './globals.css'
import type {Metadata} from 'next'
export const metadata:Metadata={title:'RedSeal | Research document review',description:'Remote research document verification',robots:{index:false,follow:false}}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
