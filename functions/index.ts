import { handleProxy } from './proxy.ts'

// 站点函数入口：运行时逻辑在 proxy.ts，打包时 index.ts 必须留在函数目录根部
Deno.serve(handleProxy)