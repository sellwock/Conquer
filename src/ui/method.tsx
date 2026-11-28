import { LEAGUES } from '../model/leagues';
import { MODEL_WEIGHT, modelHasSay } from '../model/parlays';
import type { GameData } from '../model/types';
import { blendText, propMixText } from './parlays';

export function Method(props: { game: GameData }) {
  const g = props.game;
  const lg = LEAGUES[g.league];
  return (
    <div class="method card prose">
      <h2>How the simulator works</h2>
      <p>
        Each simulation plays the game one possession at a time, about {Math.round(lg.pace)} per team in {lg.label === 'NBA' ? 'an NBA' : 'a college'} game. On every trip, one
        of the five players on the floor ends the possession, chosen by usage rate. He turns it over, draws a shooting foul, or takes a shot from one of five zones: the
        restricted area, the rest of the paint, mid-range, the corners, or above the break. His make rate in that zone is adjusted for the defense's record against that
        zone, home court, and how stretched his lineup is for shot creation.
      </p>
      <h3>Where the numbers come from</h3>
      <ul>
        <li>
          <b>Player tendencies</b> come from each team's last {g.demo ? 'several' : 'ten'} completed games on ESPN. The box scores give minutes, usage, turnovers, free
          throws, rebounding, assists, steals, blocks and fouls. The play-by-play gives every shot's location and who assisted whom. Players new to a team use their season
          averages. Everything is shrunk toward league norms by sample size, so a hot week doesn't become a superstar, but usage and per-minute rates only lightly
          (15 and 20 minutes of league average), so stars stay stars: heavier shrinking pulled their projections toward the middle when checked against real box scores.
        </li>
        <li>
          <b>Team defense</b> is the opponents' shooting by zone and turnover rate in those same games, shrunk heavily toward league average.
        </li>
        <li>
          <b>Pace</b> blends both teams' recent possessions per game.
        </li>
        <li>
          <b>Injuries</b> come from ESPN's injury report. Anyone listed as out starts on the bench; flip the switch to clear him.
        </li>
      </ul>
      <h3>What happens when someone sits</h3>
      <p>
        His minutes are redistributed to healthy teammates, with players at his position absorbing more and nobody passing {lg.playerMinCap + 6} minutes. Rotations follow those
        minute targets: starters open each half, players with early foul trouble sit, closers play the last five minutes of a close game, and benches empty in blowouts.
        {g.league === 'nba' &&
          ' In NBA games each simulation also nudges every player\'s minutes up or down around his projection, as real nights vary, so his lines spread the way real ones do.'}
        Losing a high-usage creator hurts twice: his possessions go to less efficient teammates, and lineups without enough shot creation or passing shoot worse and turn it
        over more.
        {g.league === 'nba' &&
          " When judging a lineup's shot creation, unproven players with few minutes count as below-average creators, so a team leaning on them doesn't look stronger than it is."}
      </p>
      <h3>Inside a possession</h3>
      <ul>
        <li>Assists come from a passing network: each passer's share of assists to each teammate.</li>
        <li>
          Misses can be blocked, more often at the rim and with shot blockers on the floor. Offensive rebounds pit the two lineups' rebounding rates against each other,
          with diminishing returns.
        </li>
        <li>
          Fouls accumulate. The bonus is live, players in foul trouble defend more carefully, and {lg.foulOut} fouls end a night. The whistle slider scales every foul call
          and so shifts free throws, foul trouble and rotations.
        </li>
        <li>
          Late in close games, leaders milk the clock, trailing teams hurry and hunt threes, teams down one to three hold for the last shot, and trailing defenses foul on
          purpose: down four to nine inside {lg.intentionalFoulWindow} seconds, or down one to three once the leader could run out the clock.
        </li>
        <li>Big leads breed a little complacency and deficits a little urgency, which keeps the spread of results in line with real games.</li>
      </ul>
      <h3>Reading the results</h3>
      <p>
        Win chances carry sampling error of about ±1.4 points at 5,000 simulations. The typical game is a real simulation, the one whose margin, total and main
        scorers sit nearest the middle, so you can read its box score and play-by-play as a plausible version of tonight. Fixing the seed makes every number reproducible
        and shareable.
      </p>
      <h3>Suggested parlays</h3>
      <p>
        Parlays use only legs with a posted price: moneylines, spreads and totals. Legs from the same game are scored together from that game's simulations, so legs that tend to
        win together are priced that way. Legs from different games are treated as independent. Model chances are weighted against the market's no-vig odds by how much the
        model earned in backtests on last season's games, where the market alone did best on most bets. For {lg.label} games, {blendText(MODEL_WEIGHT[g.league])}
        {modelHasSay(g.league)
          ? '.'
          : ", so no weighted suggestion can beat the vig. The tab therefore opens on the simulation's own picks, ranked by its chances alone and labeled as such; their expected returns are likely overstated."}{' '}
        A switch on the tab moves between the two rankings. A suggestion needs positive expected value, a minimum hit chance and a capped price. Player props use the
        book's posted lines from ESPN and each player's line in every simulation, so a prop and the game result are scored together. Props have no backtest, so only the
        simulation's ranking can pick them, and there they count {propMixText()}: the first graded props showed the simulation projecting stars under their lines
        and far too sure of itself. Players projected under 15 minutes are left out. Simulating the slate fetches every game's props too; lines for
        games other than the open one are as of that game's simulation, cached for 30 minutes. During a game simulated from now, the book's in-game prop
        lines are read every two minutes and priced as each player's stats so far plus the simulated rest of the game. "All live games" does the same for
        every game in progress (2,000 sims each from its current state, refreshed every two minutes while open) and builds live parlays across them. The
        in-game book's live moneyline, spread and total join those parlays too, priced from the simulated final scores. A game in progress opens
        simulated from now, and its Outlook tab leads with the top live bets. The Track record grades props going forward: the scheduled job saves each
        game's posted lines with the simulation's chances before tip-off, mid-game from the in-game book (twice, plus once early and once late in each game), and right after a player is ruled out. From
        those graded lines it also fits a small model of how often an over wins given the book's odds and the simulation's disagreement, and scores each day's
        picks with a fit of earlier days only; the Track record shows that out-of-sample record, and calls it tested only once it's clearly ahead. Once that
        model is fitted, it prices the props: the tab opens on "Pick model", and Best bets (here and at the top of the slate board) lists its single bets, one per
        player, each needing a 3% expected return at a price no longer than +200, under its record. If the record isn't ahead, the picks stay hidden until you
        ask for them. Live picks come with a record only for the middle of a game (NBA 2nd and 3rd quarters, where the live lines are logged and graded); picks from the opening and closing stretches are listed apart, marked untested, until the lines logged there have a record of their own on fresh lines, ahead over at least 100 picks; even then their picks on older lines stay apart, since this early or late a line the book hasn't touched in minutes has often moved or been suspended. A switch under the live picks sends a browser notification the first time one appears on a line the book changed in the last five
        minutes, once per bet, and only while the live record is ahead. Parlays in that ranking join picks from different games; picks that share a game are shown with the lowest same-game price worth taking,
        since a book prices those below the legs multiplied. The simulation's own ranking stays one tap away, marked unproven. The
        slate board's Injury news card watches ESPN's injury report every two minutes and reprices any game where someone with real minutes was newly ruled
        out, with and without him, to show which props his absence moves before the book catches up. These are suggestions from a model,
        not advice.
      </p>
      <h3>Limits</h3>
      <ul>
        <li>Individual defense beyond steals, blocks, rebounding and fouls isn't modeled; neither are matchups, rest, travel or motivation.</li>
        <li>Shot zones depend on ESPN's play text. College feeds rarely list shot distances, so college zones are coarser.</li>
        <li>Overtime comes up in about 3.7% of simulated NBA games against roughly 6% in real ones; the endgame is simpler than real coaching.</li>
        <li>The model knows nothing the box scores don't. Use it to reason about scenarios, not as a betting service.</li>
      </ul>
      <h3>Data for this game</h3>
      <ul>
        <li>
          {g.away.name}: {g.away.source || 'league priors'}
        </li>
        <li>
          {g.home.name}: {g.home.source || 'league priors'}
        </li>
        {g.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
