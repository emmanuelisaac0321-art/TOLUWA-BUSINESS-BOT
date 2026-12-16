const games = new Map();

const truths = [
  'What is the biggest lie you have ever told?',
  'Who was your first crush?',
  'What is one secret you have never shared?',
  'What is your most embarrassing moment?',
  'Have you ever liked someone in this group?',
  'What is one thing you wish you could change about yourself?'
];

const dares = [
  'Send a funny voice note to the group.',
  'Describe yourself using only three emojis.',
  'Let the group choose your WhatsApp status for 10 minutes.',
  'Sing a short part of your favourite song.',
  'Send a funny selfie if you are comfortable.',
  'Give three people in this group a genuine compliment.'
];

const riddles = [
  { q: 'What has keys but cannot open locks?', a: 'piano' },
  { q: 'What gets wetter the more it dries?', a: 'towel' },
  { q: 'What has a face and two hands but no arms or legs?', a: 'clock' },
  { q: 'What has many teeth but cannot bite?', a: 'comb' },
  { q: 'What goes up but never comes down?', a: 'age' }
];

const quizzes = [
  { q: 'What is the capital of Nigeria?', a: 'abuja' },
  { q: 'Which planet is known as the Red Planet?', a: 'mars' },
  { q: 'How many days are in a leap year?', a: '366' },
  { q: 'What is the largest ocean on Earth?', a: 'pacific ocean' },
  { q: 'Which animal is known as the King of the Jungle?', a: 'lion' }
];

const choices = [
  'Would you rather be able to fly or become invisible?',
  'Would you rather be rich or famous?',
  'Would you rather travel to the past or the future?',
  'Would you rather never use social media again or never watch TV again?',
  'Would you rather have unlimited money or unlimited free time?'
];

const pick = list => list[Math.floor(Math.random() * list.length)];

async function reply(sock, jid, message, text, mentions) {
  await sock.sendMessage(jid, {
    text,
    ...(mentions ? { mentions } : {})
  }, { quoted: message });
}

function winner(board) {
  const lines = [
    [0,1,2], [3,4,5], [6,7,8],
    [0,3,6], [1,4,7], [2,5,8],
    [0,4,8], [2,4,6]
  ];

  for (const [a,b,c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }

  return board.every(Boolean) ? 'draw' : null;
}

function drawBoard(board) {
  return [
    ` ${board[0] || '1'} │ ${board[1] || '2'} │ ${board[2] || '3'} `,
    '───┼───┼───',
    ` ${board[3] || '4'} │ ${board[4] || '5'} │ ${board[5] || '6'} `,
    '───┼───┼───',
    ` ${board[6] || '7'} │ ${board[7] || '8'} │ ${board[8] || '9'} `
  ].join('\n');
}

function botMove(board) {
  const lines = [
    [0,1,2], [3,4,5], [6,7,8],
    [0,3,6], [1,4,7], [2,5,8],
    [0,4,8], [2,4,6]
  ];

  // Win if possible, otherwise block the player's winning move.
  for (const mark of ['O', 'X']) {
    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;
      const test = [...board];
      test[i] = mark;
      if (winner(test) === mark) {
        board[i] = 'O';
        return;
      }
    }
  }

  if (!board[4]) {
    board[4] = 'O';
    return;
  }

  const corners = [0, 2, 6, 8].filter(i => !board[i]);
  const available = corners.length
    ? corners
    : board.map((v, i) => v ? -1 : i).filter(i => i !== -1);

  if (available.length) {
    board[pick(available)] = 'O';
  }
}

async function handleGameCommand({ sock, message, jid, command, args }) {
  if (command === 'truth') {
    await reply(sock, jid, message, `🤔 *TRUTH TIME!*\n\n${pick(truths)}`);
    return true;
  }

  if (command === 'dare') {
    await reply(sock, jid, message, `🔥 *DARE TIME!*\n\n${pick(dares)}`);
    return true;
  }

  if (command === 'wouldyourather') {
    await reply(sock, jid, message, `⚖️ *WOULD YOU RATHER?*\n\n${pick(choices)}\n\nReply with your choice!`);
    return true;
  }

  if (command === 'coinflip') {
    const result = Math.random() < 0.5 ? '🪙 HEADS' : '🪙 TAILS';
    await reply(sock, jid, message, `The coin landed on: *${result}*`);
    return true;
  }

  if (command === 'dice') {
    const result = Math.floor(Math.random() * 6) + 1;
    await reply(sock, jid, message, `🎲 You rolled a *${result}*!`);
    return true;
  }

  if (command === 'riddle' || command === 'quiz' || command === 'mathquiz') {
    let question;

    if (command === 'riddle') {
      question = pick(riddles);
    } else if (command === 'quiz') {
      question = pick(quizzes);
    } else {
      const a = Math.floor(Math.random() * 20) + 1;
      const b = Math.floor(Math.random() * 20) + 1;
      question = { q: `What is ${a} + ${b}?`, a: String(a + b) };
    }

    games.set(jid, { type: command, answer: question.a });

    await reply(
      sock, jid, message,
      `🧠 *${command.toUpperCase()} CHALLENGE*\n\n${question.q}\n\nReply with:\n.answer your answer`
    );
    return true;
  }

  if (command === 'answer') {
    const game = games.get(jid);

    if (!game || !['riddle', 'quiz', 'mathquiz'].includes(game.type)) {
      await reply(sock, jid, message, 'There is no active question. Start with .riddle, .quiz or .mathquiz.');
      return true;
    }

    const answer = args.join(' ').trim().toLowerCase();

    if (!answer) {
      await reply(sock, jid, message, 'Please provide your answer. Example: .answer Abuja');
      return true;
    }

    if (answer === game.answer.toLowerCase()) {
      games.delete(jid);
      await reply(sock, jid, message, '🎉 *Correct answer! Well done!*');
    } else {
      await reply(sock, jid, message, '❌ Not quite right! Try again.');
    }

    return true;
  }

  if (command === 'guess') {
    let game = games.get(jid);

    if (!game || game.type !== 'guess' || args[0]?.toLowerCase() === 'new') {
      const number = Math.floor(Math.random() * 20) + 1;
      games.set(jid, { type: 'guess', answer: number });
      await reply(sock, jid, message, '🔢 *GUESS THE NUMBER!*\n\nI have picked a number between 1 and 20.\nSend your guess using:\n.guess 10');
      return true;
    }

    const guess = Number(args[0]);

    if (!Number.isInteger(guess) || guess < 1 || guess > 20) {
      await reply(sock, jid, message, 'Enter a whole number from 1 to 20. Example: .guess 12');
      return true;
    }

    if (guess === game.answer) {
      games.delete(jid);
      await reply(sock, jid, message, '🎉 Correct! You guessed the number. Send .guess to play again.');
    } else {
      await reply(sock, jid, message, guess < game.answer ? '📈 Too low! Try again.' : '📉 Too high! Try again.');
    }

    return true;
  }

  if (command === 'tictactoe') {
    games.set(jid, { type: 'tictactoe', board: Array(9).fill(null) });
    await reply(sock, jid, message,
      `⭕ *TIC-TAC-TOE: YOU vs BOT*\n\nYou are X. I am O.\n\n${drawBoard(Array(9).fill(null))}\n\nUse .ttt 1 to 9 to make your move.`
    );
    return true;
  }

  if (command === 'ttt') {
    const game = games.get(jid);

    if (!game || game.type !== 'tictactoe') {
      await reply(sock, jid, message, 'Start a game first with .tictactoe');
      return true;
    }

    const position = Number(args[0]) - 1;

    if (!Number.isInteger(position) || position < 0 || position > 8 || game.board[position]) {
      await reply(sock, jid, message, 'Choose an empty square from 1 to 9.');
      return true;
    }

    game.board[position] = 'X';
    let result = winner(game.board);

    if (!result) {
      botMove(game.board);
      result = winner(game.board);
    }

    if (result) {
      games.delete(jid);
      const ending = result === 'X' ? '🎉 You win!' : result === 'O' ? '🤖 I win!' : '🤝 It is a draw!';
      await reply(sock, jid, message, `${drawBoard(game.board)}\n\n${ending}\nStart again with .tictactoe`);
    } else {
      await reply(sock, jid, message, `${drawBoard(game.board)}\n\nYour turn! Use .ttt 1 to 9.`);
    }

    return true;
  }

  return false;
}

module.exports = handleGameCommand;
