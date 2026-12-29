import { profiles } from '../profile.js'
import { active } from '../session.js'
import { showcase } from '../launch/scene.js'
import './login.css'

let preview
try {
  preview = showcase()
  preview.mount({ host: document.body, area: document.getElementById('bootStage') })
} catch (error) {
  console.error(error)
}

export function openGame(android, enter) {
  function play() {
    preview?.destroy()
    preview = null
    enter()
  }
  if (!android || active) return play()
  document.body.classList.add('signIn')
  profiles(null, play, preview)
}
