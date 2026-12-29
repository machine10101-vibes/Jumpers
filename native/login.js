import { profiles } from '../profile.js'
import { active } from '../session.js'
import './login.css'

export function openGame(android, enter) {
  // A new Android WebView has a fresh session. A reload after an in-game
  // sign-in retains the pilot until logout or the end of that session.
  if (!android || active) return enter()
  document.body.classList.add('signIn')
  profiles(null, enter)
}
