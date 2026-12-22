import { useState } from 'react'
import { readChama } from '../chama.js'

export default function Restore({ change }) {
  const [reading, setReading] = useState(false)

  async function restore(event) {
    const input = event.currentTarget
    const [file] = input.files
    if (!file) return
    setReading(true)
    let data = null
    try { data = JSON.parse(await file.text()) } catch { /* readChama explains the problem */ }
    input.value = ''
    setReading(false)
    change(() => readChama(data), 'Backup restored.')
  }

  return <label className="file">Restore a backup<input type="file" accept=".json,application/json" disabled={reading} onChange={restore} /></label>
}
