// The stylesheet ships as written (src/styles.css): tsc copies only code.
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
copyFileSync('src/styles.css', 'dist/styles.css')
