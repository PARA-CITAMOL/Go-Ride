import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const extensions = ['.ts', '.tsx']

registerHooks({
  resolve(specifier, context, nextResolve) {
    const isRelative = specifier.startsWith('./') || specifier.startsWith('../')
    const hasExtension = /\.[a-z]+$/i.test(specifier)

    if (isRelative && !hasExtension && context.parentURL?.startsWith('file:')) {
      const base = fileURLToPath(new URL(specifier, context.parentURL))
      for (const extension of extensions) {
        if (existsSync(base + extension)) {
          return nextResolve(specifier + extension, context)
        }
      }
    }

    return nextResolve(specifier, context)
  },
})
