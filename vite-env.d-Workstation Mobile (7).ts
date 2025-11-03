/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATABASE_URL: string
  readonly VITE_PROXY_URL: string
  // more env variables...
}

interface _ImportMeta {
  readonly env: ImportMetaEnv
}


