
export async function sendMessage(prompt) {
  if (!window.puter) throw new Error("puter not loaded")

 
  await window.puter.ready

 
  if (!window.puter.auth.isSignedIn()) {
    await window.puter.auth.signIn()
  }

  const res = await window.puter.ai.chat({
    model: "openai/gpt-4.1-nano",
    prompt,
  })

  return res.message.content
}
























// export async function sendMessage(prompt) {
//   return new Promise((resolve) => {
//     setTimeout(() => {
//       resolve(generateDemoResponse(prompt))
//     }, 800)
//   })
// }

// function generateDemoResponse(prompt) {
//   const responses = [
//     "That's an interesting question.",
//     "Here is a short explanation.",
//     "Let me help you with that.",
//     "This is a demo AI response.",
//     "Sure! Here's what I think:",
//   ]

//   const random =
//     responses[Math.floor(Math.random() * responses.length)]

//   return `${random}\n\nYou said: "${prompt}"`
// }
