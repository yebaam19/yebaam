import { format, resolveConfig } from 'prettier'
import { expect, it } from 'vitest'

it('removes unused imports when formatting TypeScript with the project plugins', async () => {
  const filepath = 'src/example.ts'
  const config = await resolveConfig(filepath)
  const source = "import { readFile } from 'node:fs'\nexport const count: number = 1"
  const output = await format(source, { ...config, filepath })

  expect(output).not.toContain('readFile')
  expect(output).toContain('export const count')
})
