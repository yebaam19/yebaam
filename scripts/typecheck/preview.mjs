import { isAbsolute, normalize, relative, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { parseArgs } from 'node:util'
import { createFileSystemLayer } from 'typescript/fs'
import { API, formatDiagnostics, sortAndDeduplicateDiagnostics } from 'typescript/sync'

const usage = `pnpm typecheck:preview [--files-only] [path.tsx]
Pipe the proposed file contents to stdin, or omit the path and pipe a JSON object
mapping project-relative paths to complete source strings (null removes a file).
The default checks consumers too. Nothing is written to the project.`

function parseChanges(input, path, filesOnly) {
  const changes = path ? { [path]: input } : JSON.parse(input)
  if (!changes || typeof changes !== 'object' || Array.isArray(changes) || !Object.keys(changes).length) {
    throw new Error('Expected a nonempty object of proposed TypeScript files.')
  }

  const files = new Map()
  const removedPaths = []
  for (const [name, source] of Object.entries(changes)) {
    const blocked = name.split(/[/\\]/).some((part) => ['..', '.git', '.next', 'node_modules'].includes(part))
    if (isAbsolute(name) || blocked || !/\.tsx?$/.test(name) || name.includes('\0')) {
      throw new Error(`Expected a project-relative .ts or .tsx source path: ${name}`)
    }
    const file = resolve(name)
    if (files.has(file)) throw new Error(`Duplicate path: ${name}`)
    if (source === null) {
      if (filesOnly) throw new Error('Remove --files-only to check a deletion and its consumers.')
      removedPaths.push(file)
    } else if (typeof source !== 'string') {
      throw new Error(`Expected source text or null for ${name}`)
    }
    files.set(file, source)
  }
  const contents = [...files].filter(([, source]) => source !== null)
  return { files, fileSystem: createFileSystemLayer(contents, { removedPaths }) }
}

function projectFiles(project) {
  return new Set(project.program.getSourceFileNames().map(normalize))
}

function check(api, { files, fileSystem }, filesOnly) {
  const configs = [resolve('tsconfig.json'), resolve('workers/music-cache/tsconfig.json')]
  const base = api.createSnapshot({ openProjects: configs })
  const proposed = base.update({ fileSystem, ensurePrograms: true })
  const unchecked = new Set(files.keys())
  const diagnostics = []

  for (const config of configs) {
    const original = base.getConfiguredProject(config)
    const project = proposed.getConfiguredProject(config)
    if (!original || !project) throw new Error(`Could not load TypeScript project: ${config}`)
    const before = projectFiles(original)
    const after = projectFiles(project)
    const affected = []
    for (const [file, source] of files) {
      const sources = source === null ? before : after
      if (!sources.has(file)) continue
      unchecked.delete(file)
      affected.push(file)
    }
    if (!affected.length) continue

    const { program } = project
    const scope = filesOnly ? affected : undefined
    diagnostics.push(
      ...program.getConfigFileParsingDiagnostics(),
      ...program.getProgramDiagnostics(),
      ...program.getSyntacticDiagnostics(scope),
      ...program.getSemanticDiagnostics(scope)
    )
    // Global diagnostics force a full semantic pass even when only one file was requested.
    if (!filesOnly) diagnostics.push(...program.getGlobalDiagnostics())
  }
  if (unchecked.size) {
    const paths = [...unchecked].map((file) => relative(process.cwd(), file))
    throw new Error(`Files outside the checked projects or missing deletion targets: ${paths.join(', ')}`)
  }
  if (diagnostics.length) {
    process.stderr.write(formatDiagnostics(sortAndDeduplicateDiagnostics(diagnostics), api))
    return 1
  }
  const scope = filesOnly ? 'proposed files only' : 'affected projects including consumers'
  console.log(`TypeScript preview passed (${scope}). No files written.`)
  return 0
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { 'files-only': { type: 'boolean' }, help: { type: 'boolean' } },
    allowPositionals: true,
  })
  if (values.help) {
    console.log(usage)
    return 0
  }
  if (positionals.length > 1 || process.stdin.isTTY) throw new Error(usage)
  const input = await text(process.stdin)
  if (!input) throw new Error(usage)
  const changes = parseChanges(input, positionals[0], values['files-only'])
  const api = new API()
  try {
    return check(api, changes, values['files-only'])
  } finally {
    api.close()
  }
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
