export default function Guide() {
  return (
    <article className="prose">
      <h1>How it works</h1>
      <p>Memories fade on a curve, and each successful recall makes the next fade slower. Spaced repetition uses that: it shows you a card just before you would forget it, so you spend time only on what needs it.</p>
      <h2>Answering</h2>
      <p>Try to recall the answer before you reveal it. Then be honest about how it went.</p>
      <table>
        <tbody>
          <tr><th>Again</th><td>You forgot. The card returns in 10 minutes and gets more frequent.</td></tr>
          <tr><th>Hard</th><td>You got it, with real effort. The gap grows slowly.</td></tr>
          <tr><th>Good</th><td>You got it. The gap grows by the card's own multiplier.</td></tr>
          <tr><th>Easy</th><td>Instant recall. The gap grows fastest and the card gets rarer.</td></tr>
        </tbody>
      </table>
      <p>Each button shows when you will next see the card. Every card keeps its own multiplier, which changes with your answers, so the schedule fits how well you know that card.</p>
      <h2>Making good cards</h2>
      <ul>
        <li><b>One fact per card.</b> Two small cards beat one long one.</li>
        <li><b>Use your own words.</b> Copied text is easy to recognize and hard to recall.</li>
        <li><b>Ask a real question.</b> It should have one clear answer.</li>
        <li><b>Review a little every day.</b> Ten minutes daily beats an hour on Sunday.</li>
      </ul>
      <h2>Keyboard</h2>
      <p><kbd>Space</kbd> reveal · <kbd>1</kbd> Again · <kbd>2</kbd> Hard · <kbd>3</kbd> Good · <kbd>4</kbd> Easy · <kbd>U</kbd> undo · <kbd>E</kbd> edit · <kbd>Esc</kbd> exit</p>
      <h2>Your data</h2>
      <p>Signed-in cards are stored in your own account and also kept on your device, so reviews work offline and sync later. Guest cards stay in this browser only. You can export everything at any time.</p>
      <p className="muted small">The schedule is a variant of SM-2, the algorithm behind Anki and SuperMemo.</p>
    </article>
  );
}
