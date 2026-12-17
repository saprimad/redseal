const config={
 serverExternalPackages:['@electric-sql/pglite','pg','@aws-sdk/client-s3','pdf-lib'],
 async headers(){return [{source:'/:path*',headers:[
 {key:'Referrer-Policy',value:'no-referrer'},{key:'X-Content-Type-Options',value:'nosniff'},{key:'X-Frame-Options',value:'DENY'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}
 ]}]}
}
export default config
