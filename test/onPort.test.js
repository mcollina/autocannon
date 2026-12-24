'use strict'

const path = require('path')
const { test } = require('node:test')
const spawn = require('child_process').spawn
const { once } = require('events')
const split = require('split2')
const hasAsyncHooks = require('has-async-hooks')

test('--on-port flag', { skip: !hasAsyncHooks(), timeout: 30000 }, (t) => {
  const lines = [
    /Running 1s test @ .*$/,
    /10 connections.*$/,
    /$/,
    /.*/,
    /$/,
    /Stat.*2\.5%.*50%.*97\.5%.*99%.*Avg.*Stdev.*Max.*$/,
    /.*/,
    /Latency.*$/,
    /$/,
    /.*/,
    /Stat.*1%.*2\.5%.*50%.*97\.5%.*Avg.*Stdev.*Min.*$/,
    /.*/,
    /Req\/Sec.*$/,
    /$/,
    /Bytes\/Sec.*$/,
    /.*/,
    /$/,
    /Req\/Bytes counts sampled once per second.*$/,
    /# of samples: 10*$/,
    /$/,
    /.* requests in ([0-9]|\.)+s, .* read/
  ]

  t.plan(lines.length * 2, { wait: true })

  const child = spawn(process.execPath, [
    path.join(__dirname, '..'),
    '-c', '10',
    '-d', '1',
    '--on-port', '/',
    '--', 'node', path.join(__dirname, './targetProcess')
  ], {
    cwd: __dirname,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false
  })

  t.after(() => waitForExit(child))

  child
    .stderr
    .pipe(split())
    .on('data', (line) => {
      const regexp = lines.shift()
      t.assert.ok(regexp, 'we are expecting this line')
      t.assert.ok(regexp.test(line), 'line matches ' + regexp)
    })
})

test('assume --on-port flag if -- node is set', { skip: !hasAsyncHooks(), timeout: 30000 }, (t) => {
  const lines = [
    /Running 1s test @ .*$/,
    /10 connections.*$/,
    /$/,
    /.*/,
    /$/,
    /Stat.*2\.5%.*50%.*97\.5%.*99%.*Avg.*Stdev.*Max.*$/,
    /.*/,
    /Latency.*$/,
    /$/,
    /.*/,
    /Stat.*1%.*2\.5%.*50%.*97\.5%.*Avg.*Stdev.*Min.*$/,
    /.*/,
    /Req\/Sec.*$/,
    /$/,
    /Bytes\/Sec.*$/,
    /.*/,
    /$/,
    /Req\/Bytes counts sampled once per second.*$/,
    /# of samples: 10*$/,
    /$/,
    /.* requests in ([0-9]|\.)+s, .* read/
  ]

  t.plan(lines.length * 2, { wait: true })

  const child = spawn(process.execPath, [
    path.join(__dirname, '..'),
    '-c', '10',
    '-d', '1',
    '/',
    '--', 'node', path.join(__dirname, './targetProcess')
  ], {
    cwd: __dirname,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false
  })

  t.after(() => waitForExit(child))

  child
    .stderr
    .pipe(split())
    .on('data', (line) => {
      const regexp = lines.shift()
      t.assert.ok(regexp, 'we are expecting this line')
      t.assert.ok(regexp.test(line), 'line matches ' + regexp + `actual: ${line}  expected: ${regexp}`)
    })
})

// Let autocannon exit on its own so it can stop the target process first:
// killing it early would orphan the target, which keeps the stderr pipe
// open and the test process alive. Only force it if it does not finish.
async function waitForExit (child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const timer = setTimeout(() => child.kill(), 10000)
  await once(child, 'exit')
  clearTimeout(timer)
}

test('--on-port reports a spawn command that cannot start instead of crashing', { skip: !hasAsyncHooks(), timeout: 30000 }, async (t) => {
  const child = spawn(process.execPath, [
    path.join(__dirname, '..'),
    '-d', '1',
    '--on-port', '/',
    '--', 'autocannon-no-such-command'
  ], {
    cwd: __dirname,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe']
  })
  t.after(() => waitForExit(child))

  let stderr = ''
  child.stderr.on('data', (chunk) => { stderr += chunk })
  const [code] = await once(child, 'close')

  t.assert.strictEqual(code, 1)
  t.assert.match(stderr, /Failed to start "autocannon-no-such-command"/)
  t.assert.doesNotMatch(stderr, /Unhandled 'error' event/)
})
