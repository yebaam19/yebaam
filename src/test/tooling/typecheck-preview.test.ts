import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'

const project = mkdtempSync(join(tmpdir(), 'yebaam-typecheck-'))
const preview = resolve('scripts/typecheck/preview.mjs')
const original = 'export const label = "ready"'
const worker = 'workers/music-cache'

function run(input: string, ...args: string[]) {
  const result = spawnSync(process.execPath, [preview, ...args], {
    cwd: project,
    encoding: 'utf8',
    input,
    timeout: 15000,
  })
  if (result.error) throw result.error
  return result
}

beforeAll(() => {
  mkdirSync(join(project, 'src'))
  mkdirSync(join(project, worker), { recursive: true })
  const compilerOptions = { strict: true, noEmit: true, incremental: true, skipLibCheck: true, module: 'esnext' }
  writeFileSync(
    join(project, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { ...compilerOptions, moduleResolution: 'bundler', paths: { '@/*': ['./src/*'] } },
      include: ['src/**/*.ts', 'src/**/*.tsx'],
    })
  )
  writeFileSync(join(project, 'src/label.ts'), original)
  writeFileSync(join(project, 'src/view.ts'), 'import { label } from "@/label"; const text: string = label')
  writeFileSync(join(project, 'src/shared.ts'), 'export const ttl = 60')
  writeFileSync(
    join(project, worker, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions,
      include: ['*.ts', '../../src/shared.ts'],
    })
  )
  writeFileSync(join(project, worker, 'index.ts'), 'import { ttl } from "../../src/shared"; const age: number = ttl')
})

afterAll(() => rmSync(project, { recursive: true, force: true }))

it('finds an incompatible consumer even when the edited file passes in isolation', () => {
  const source = 'export const label = 123'
  const focused = run(source, '--files-only', 'src/label.ts')
  expect(focused.status, focused.stderr).toBe(0)
  const full = run(source, 'src/label.ts')
  expect(full.status).toBe(1)
  expect(full.stderr).toMatch(/view\.ts.*TS2322/)
  expect(readFileSync(join(project, 'src/label.ts'), 'utf8')).toBe(original)
})

it('resolves a coordinated move and a new import without writing files or build info', () => {
  const result = run(
    JSON.stringify({
      'src/label.ts': null,
      'src/nested/name.ts': original,
      'src/view.ts': 'import { label } from "@/nested/name"; const text: string = label',
    })
  )
  expect(result.status, result.stderr).toBe(0)
  expect(readdirSync(join(project, 'src')).sort()).toEqual(['label.ts', 'shared.ts', 'view.ts'])
  expect(existsSync(join(project, 'tsconfig.tsbuildinfo'))).toBe(false)
})

it('checks callers of a deleted module and rejects a focused deletion', () => {
  const change = JSON.stringify({ 'src/label.ts': null })
  expect(run(change).stderr).toMatch(/view\.ts.*TS2307/)
  expect(run(change, '--files-only').status).toBe(2)
})

it('reports syntax and type errors in new files', () => {
  expect(run('export const broken =', 'src/new.tsx').stderr).toContain('TS1109')
  expect(run('const n: number = "bad"', '--files-only', 'src/new.ts').stderr).toContain('TS2322')
})

it('checks the Worker too when a shared module changes', () => {
  const result = run('export const ttl = "60"', 'src/shared.ts')
  expect(result.status).toBe(1)
  expect(result.stderr).toMatch(/index\.ts.*TS2322/)
})

it.each([
  '{}',
  'not JSON',
  '{"src/label.ts":false}',
  '{"../outside.ts":""}',
  '{"excluded.ts":""}',
  '{"src/missing.ts":null}',
  '{"src/label.ts":"one","./src/label.ts":"two"}',
])('rejects malformed or unchecked proposals: %s', (input) => expect(run(input).status).toBe(2))
