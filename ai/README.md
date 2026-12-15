# Cheater's Chess bot AI

This folder holds our own chess bot AI. It does not use Stockfish or any other engine.

- `bots.json`: the bot personalities and strength levels. Each bot sets how deep it searches, how much randomness it adds, and how much it values attacks, safety, the centre and material.
- `ai.js`: the bot engine (to be written next). It takes a board, a side and a bot's settings, and returns one move.

The code here is original. It doesn't copy any engine or chess.com/Komodo code.
