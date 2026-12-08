/* ==========================================================================
   Beyond 90 Minutes — Core JavaScript
   Handles: navigation, dark mode, article search/filter, live league data,
   round-by-round browsing with live polling, league Top Scorers lists, the
   match detail modal, Real Madrid post-match synopses, and Real Madrid tab
   switching.

   WHERE THE DATA COMES FROM:

   ESPN's public site API (site.api.espn.com) — scoreboard, standings, and
   team schedules. No API key, no rate limit, no proxy needed — your
   browser talks to it directly. This is why fixtures/standings just work
   the moment you load the page, with nothing to configure.

      Gotcha we ran into: soccer standings return an empty {} on the
      "/apis/site/v2/" path. You have to use "/apis/v2/" instead — see
      espnStandingsUrl() below. Also: ESPN doesn't give soccer an explicit
      "Matchday 12" field the way football-data.org did, so rounds are
      built by clustering the season's own match-dates and numbering them
      in order instead (see buildRounds/buildStageRounds further down) —
      the label reads "Matchday 12", figured out from the schedule itself
      rather than read off a field ESPN doesn't provide.

   Everything else — league Top Scorers (LEAGUE_TOP_SCORERS), Real Madrid's
   Starting XI (RM_MATCH_LINEUPS), Season Stats (RM_SQUAD_STATS), and match
   reports (RM_MATCH_INFO/RM_MATCH_SYNOPSES) — is hand-kept directly in this
   file rather than fetched live. This used to be split against a second
   API, API-Football (v3.football.api-sports.io), for the season-wide stuff
   ESPN's soccer coverage doesn't reliably give — routed through a
   Cloudflare Worker proxy (cloudflare-worker.js) to keep the key server
   side. But API-Football's free plan doesn't cover the current season at
   all (confirmed by hitting it directly — every call silently fell back to
   an old season instead of failing outright), so everything it powered was
   quietly WRONG rather than just occasionally unavailable: Season Stats
   showed last year's squad, Top Scorers showed a stale season. Top Scorers
   was the last thing on the site still depending on it (as of Sep 5 2026,
   see LEAGUE_TOP_SCORERS below) — nothing in this file calls API-Football
   any more, so the Cloudflare Worker and its API key are dormant. Fine to
   leave as-is or retire the Worker entirely; your call.

   A NOTE ON HAND-KEPT DATA (Top Scorers, Starting XI, Season Stats, match
   reports): all four update the same way — find the real number/lineup
   from a source you trust (a league's own site, ESPN, LaLiga.com, etc.),
   edit the relevant constant below, commit, push. None of these
   auto-refresh; each is only ever as current as the last time someone
   edited this file. See LEAGUE_TOP_SCORERS, RM_MATCH_LINEUPS, and
   RM_SQUAD_STATS below for the exact shape each expects, and the "HOW TO
   UPDATE" comment above each one.

   A NOTE ON THE STARTING XI + SEASON STATS (Real Madrid page): both used
   to be live fetches — the XI from ESPN's summary endpoint, squad stats
   from API-Football — and both turned out to be dead ends, for the same
   free-plan reason above. ESPN's exact soccer "lineups" payload shape was
   never confirmed either. Both are hand-kept instead, same as the match
   synopses: see RM_SQUAD_STATS below and RM_MATCH_LINEUPS further down.
   The Starting XI pitch has moved twice since. First, out of its own
   "Tactical Lineup" tab into one always-on "current XI" box sitting next
   to a "Last Match Report" panel — but that report panel was still
   API-Football, and API-Football's free plan structurally can't return
   fixtures for the current season at all, so it never had anything real
   to show. It's been removed outright (was loadRmMatchReport/
   renderMatchReportPanel/markRmMatchReportUnavailable, if you ever need
   to see what it looked like in git history). The XI itself moved a
   second time, from that one "current" box into RM_MATCH_LINEUPS — a
   lineup entry per match, keyed the same way as RM_MATCH_SYNOPSES — so
   each finished match's actual XI renders inside THAT match's own
   synopsis popup via buildLineupHtml(), not as one XI for the whole page.
   Player photos (optional, added once per player, then reused forever)
   live in RM_PLAYER_PHOTOS just above RM_MATCH_LINEUPS.

   A NOTE ON REAL MADRID SYNOPSES: see RM_MATCH_SYNOPSES below. Synopses
   live in this file itself, keyed by match ID, so they deploy with the
   rest of the site and are visible to every visitor. One thing changed
   with this rewrite: match IDs are now ESPN's event IDs (still just
   numbers, e.g. "645191"), not football-data.org's — if you'd already
   started adding synopses under the old ID scheme, you'll need to re-find
   the match by date on the live site and grab its new ID from the hint
   text under a finished match with no synopsis yet. RM_MATCH_PHOTOS (just
   below RM_MATCH_SYNOPSES) adds an optional single header photo per match,
   rendered at the top of that match's synopsis popup — same match-ID key,
   same "add a line, commit, push" workflow.
   ========================================================================== */

const ESPN_CONFIG = {
    leagues: {
        premierLeague: "eng.1",
        laLiga: "esp.1",
        championsLeague: "uefa.champions"
    },
    realMadridTeamId: 86, // ESPN's internal team ID for Real Madrid
    cacheMinutes: 5
};

/* ---- REAL MADRID POST-MATCH SYNOPSES -------------------------------------
   HOW TO USE THIS, after a Real Madrid match finishes:
     1. Open the live site's Real Madrid page and look under "Recent Results".
        A finished match with no synopsis yet shows a small hint line like
        "Match write-up coming soon" (hover it to see the match ID, e.g. 645191).
     2. Copy that number and add a line below: "645191": "Your synopsis..."
     3. Save, commit, and push to GitHub like normal. Once it deploys, your
        synopsis replaces the hint for every visitor — not just you, and not
        just on this device.
   Text can be as long as you want (a full paragraph or several) — it'll
   wrap naturally under the match card and in the match's detail popup.
   ---------------------------------------------------------------------- */
const RM_MATCH_SYNOPSES = {
    // Espanyol 1-2 Real Madrid, La Liga Round 2, Aug 22 2026 (Mourinho's second spell begins)
    "401882912": `Espanyol vs Real Madrid
La Liga round 2
The start of the second Jose Mourinho era

First half 1-1
Formation: 4-2-3-1
Real Madrid debuted with a defense formed by Carreras, Huijsen, Konate, and Dumfries. Through this lineup Mourinho has shown that if you play not a high level you will be benched in the case if Rudiger and Trent. Carreras most likely started because of the break Cucurella had after the World Cup. Mourinho formed a midfield with Bernardo Silva, Fede Valverde, and Bellingham. Valverde showed himself as a defensive pivot while Bernardo controlled the ball. Bellingham played as a box to box midfielder keeping high intensity and pressure while entering the box supporting the attack. Arda Guler most likely played in the right due to Dumfries playing as Arda Guler isn't a winger similar to Vinicius letting Dumfries overlap and progress in attack. Vinicius and Mbappe showed themselves as the stars in attack.

The score would be opened by Bellingham with a header after a free kick assist by Arda Guler. The attack flowed through both of them and they were the best players on the pitch. The first half was marked by conflict between Vinicius and the Espanyol fans with many fouls and yellow cards given and not given. Espanyol would score through their striker as Fede Valverde had not followed his mark leaving the striker alone against Courtois.

Second Half 2-1
Formation: 4-2-3-1
The match would continue as Espanyol would continue to create plays while Real Madrid were not able to score against a low block defense. Yan Diomande and Marc Cucurella would substitute Arda Guler and Alvaro Carreras at the 64th minute. Cucurella played a safe game while Diomande showed a lot of his flair as a creative fast player. At the 80th minute Mourinho with the score 1-1 would make substitutions that were important to the goal scored in the 90th minute. One of the substitutions was Carlos Espi for Bellingham. Carlos Espi would score in a play created by Yan Diomande with a pass to Mbappe in the box. carlos Espi would find the ball and score a really important goal for the player.

Post-Match
Mourinho's team won a difficult match with not a great Vini, but this game showed that Bellingham and Arda Guler can work together at least in league matches.`,

    // Real Madrid 4-1 Real Sociedad, La Liga Round 1 (postponed fixture, played Aug 26 2026 after Round 2)
    "401882919": `Real Madrid vs Real Sociedad
La Liga round 1
Mourinho

First half 1-1
Formation: 4-2-3-1
Real Madrid started the game with the same starting XI that was used against Espanyol. In the first half Real Madrid show it's worst version of the match against a dangerous Real Sociedad which looked to play with a strong defense and balls into the space. Mbappe would open the score with an amazing pass of Fede Valverde but, an error by Konate and a late track back from Carreras led to a goal by Real Sociedad's Susic.

Second half 4-1
Formation 4-2-3-1
In  this second half it became clear that in Mourinho's team the goal scorer is Mbappe. This is shown by Mbappe's position when in defense compared to Vinicius. Vinicius is not anymore the player that looks for the balls in the space, now he is the one that passes the ball for Mbappe who is looking for balls in the space with his pace. Vinicius also has a much more defensive role during defense compared to Mbappe. Which can be key in Champions League games where pressure is essential. The combination of Arda Guler and Bellingham in attack is working at least against La Liga teams. Mourinho will have to decide if this approach will continue to be taken in Champions League. Arda Guler has created 12 chances (fotmob) in La Liga the most out of any player in 2 games. Arda Guler is able to make chances for Mbappe, Vinicius, and Bellingham. Bellingham continues to have a high level similar to his World Cup performance. Having a similar role to Guler except that he is able to make plays inside the ball which led to his assist to Vini. Mbappe would do his job with 3 goals scored, HAT-TRICK for Kylian Mbappe.

Post-Match- Mourinho leaves something clear: Mbappe is the top scorer, but as stated by Mourinho " I prefer for him to score 40 goals with titles than 60 goals without titles." Mourinho expands his win history at the Bernabeu with Real Madrid (75 wins/9 draws/6 losses in 90 games.)`,

    // Real Madrid 4-0 Malaga, La Liga Round 3, Aug 30 2026 (third straight win of Mourinho's second spell)
    "401882899": `Real Madrid Victory 4-0 against Malaga
La Liga round 3
Hope

Real Madrid started with the same 4-2-3-1 with changes in the lineup as Trent started over Dumfries, Cucurella over Dumfries, and Brahim Diaz over Arda Guler. Real Madrid first 30 minutes were the best in the 2nd Mourinho era at Madrid. Trent Alexander-Arnold played his best football in Real Madrid showing that he can start over Dumfries. With an outstanding Bellingham Real Madrid opened the score in the 19th minute with a golazo solo play. Then Bellingham would score the 2nd at the 26th minute (goal counted as own goal.) In the 30th minute Trent would assist Mbappe. Then from the 30th minute to the 80th minute not much would occur and Real Madrid would play worse. Likely due to not having the pressure to win. Arda Guler showed his hunger when he came on in the 87th minute. It took him 4 minutes to change the game quickly showing he doesn't want to be a rotating player. Arda Guler would score with an assist by Vinicius. Yan Diomande hasn't shown his talent yet and many will call his signing a failure. It's hard to not judge a young player when he was signed for 140 million euros (with add-ons.) Mourinho stated that he has a lot to show and hasn't been starting/a having more minutes due to his late arrival. Diomande does show something different with the way he moves the ball. Only time will tell if Diomande will become a star or the next Franco Mastantuono. Solid defense today even though it wasn't challenged as much. Vinicius Jr needs to do more.`,

    // Real Betis 1-0 Real Madrid, La Liga Round 4, Sep 4 2026
    "401882894": `Real Betis 1-0 Real Madrid
La Liga Round 4
The different side of the same coin

Real Madrid played with the same energy as Ancelotti's team in 24/25, Xabi Alonso's 25/26, and Álvaro Arbeloa 25/26. Meaning there is no hunger. Real Madrid creates chances because they are players with quality, but the moment you face a team that plays defensively you have to score the chances you have. Some may say that the penalty should have repeated, Real Madrid should not need a penalty in the last minute to draw. Yes, Real Betis is a great team, but the difference in squad quality is massive. These games can't be lost, not a single point. At the end of the season these points are the ones that cause the biggest difference for first place. The team played a bad first half and an even worse second half. NOTHING from the midfield. Today Bellingham was not existent in attack. Valverde nothing, there is nothing to defend for the most part so he is "just there." Camavinga is an ex-player you give him a pass and you receive a rock with the shape of a ball. Vinicius can't dribble past anyone. The pass given by Guler in the first half he should have scored it, but he was sleeping in the pitch for a second. Kylian Mbappe it doesn't matter if you score a hat-trick, a poker, it doesn't matter if you can't score the goal that gives the team the advantage. The pass by Vini which he should have shot, was still a great chance to score but no. The penalty, unlucky I guess it happens but a game where nothing happens it's hard to avoid the thought what if. Mourinho is the same as Ancelotti, Xabi Alonso, and Alvaro Arbeloa: they are scared of the big names. Why if Vini is playing bad why not sub him out. Let Espi start who has shown that he can score similarly to Gonzalo Garcia. Why buy a player for 140 million euros when he isn't going to score. Arda Guler is playing great, there was no need I'm not sure what the board was thinking. I'm sure that Diomande is still developing, but if I buy a player for 140 million I want him to do everything in the club. A signing of that amount should a star, should be in any graphic, social media posts, and every game. However, he isn't? Mourinho said some of his decisions are based on the amount of time some players had to train due to the World Cup and the time they were signed. This doesn't make sense with the right back. Why not start Trent when you are going to have the ball, yes he will likely lose the 1v1 vs  Fran Garcia, but he will be incredible in attack. Lastly, honor to Espi for signing for Real Madrid and living a dream even though he will not get minutes because the front 2 + Diomande/Arda Guler is untouchable for any coach at this point (Endrick will have even less development when he is back from injury.)`,

    // Real Madrid 2-1 Inter Milan, Champions League Matchday 1, Sep 8 2026
    "rm-inter-2026-09-08": `Real Madrid 2-1 Inter Milan
Champions League Matchday 1

Real Madrid with a correct game against Inter Milan, many missed chances which will hopefully as the season progresses become converted into more goals. Mbappe opened the score at the 14th minute and Valverde made it 2-0 at the 23rd minute. Inter had the possession for long periods of time during the match which isn't a good sign. Inter also converted that possession into 21 shots, which without Courtois does shots would have been converted into goals for Inter. Jose Mourinho's first Champions League game at Real Madrid since his return, Mbappe scored his 71st goal in the competition which are the same as Real Madrid legend Raul Gonzalez.`,

    // Real Madrid 4-1 Rayo Vallecano, La Liga Matchday 5, Sep 12 2026
    "rm-rayo-2026-09-12": `Real Madrid 4-1 Rayo Vallecano
La Liga Matchday 5
A great game, an expected game. Great performances from Bellingham and Mbappe, dominance of the ball, not much trouble in defense (besides the goal by Sergio Camello from Rayo Vallecano). The games at home should be dominated by Real Madrid throughout the season for La Liga.`,

    // Elche 2-3 Real Madrid, La Liga Matchday 6, Sep 15 2026
    "rm-elche-2026-09-15": `Elche 2-3 Real Madrid
La Liga Matchday 6
A difficult game won 3-2 away. A game that showed a great side of Real Madrid in the first half. The second half showed that the players get too comfortable needing a late game winner by Carlos Espi to get the 3 points. Every game has to get played no matter the lineup quality but, Real Madrid can't be losing a 2-0 lead like this. Hopefully Mourinho is able to make changes for this to not happen as games like these are the ones that lose a team the league.`,

    // Atletico Madrid 2-1 Real Madrid, La Liga Matchday 7, Sep 20 2026
    "rm-atletico-2026-09-20": `Atletico Madrid 2-1 Real Madrid
Real Madrid Matchday 7
Real Madrid lost in a awfully played game by Real Madrid, in which the referee also became the protagonist. Not much from many of the players in attack, Real Madrid was dominated in a game in which nothing different was created. Something I have noticed is that players don't know when a red card is worth it and not. A red card at the start of the second half which causes a penalty (and a goal) is not worth it. Huijsen just let him shoot. It's more likely that Courtois saves a shoot from open play and even he doesn't at least it's still a 11v11. In the team all of the fingers point to Vinicius who has not been playing at a high level at all.`,

    // Real Madrid 1-0 Villarreal, La Liga Matchday 8, Oct 10 2026
    "rm-villarreal-2026-10-10": `Real Madrid 1-0 Villarreal
La Liga Matchday 8
ES INSOLITO y SURREALISTA. I could only describe how I feel about the game using those words. the first half felt like an anime filler episode, what I really liked were Trent's passes and crosses throughout the game. This referee "if I speak I'm in big trouble." Vinicius started the game as a sub, Diomande on the left, and Arda Guler on the right. It didn't seem to work which led to changes in the XI during the 2nd half. Valverde was moved to the right-back position after Vini was substituted for Trent, and Guler was moved to the midfield. This worked much better, the Valverde and Tchouameni double pivot as of now does not work. When Vinicius came on he brought a better atmosphere to the Bernabeu and the squad. Diomande would score from a really good shot and a clever assist by Valverde. Real Madrid seemed it was closer to the 2nd goal than the Villarreal equalizer. In a counter attack Bellingham would assist Vinicius and it was all a very nice moment for Vini. The things that happen to Vinicius since the Ballon D'or I can't even explain. The referee gets called for var, Vinicius is seen pulling the hair of the player prior to the goal which equates to a red card as it is seen as physical offense without possession of the ball. The referee sends Vini off, this triggers Vini who will now be sanctioned for 2 matches most likely. The narrative has changed from Vinicius scoring to now Vini most likely not being able to play the next 2 La Liga matches and all of the media will focus on that now. Real Madrid overall did not play a great game. I will like to know how Valverde and Tchouameni not being compatible as a double pivot (as of now) cause changes in the XI. Will this lead to Valverde playing on the right-back and Trent in the midfield, will Trent and Dumfries not play, will either Valverde or Tchouameni not play, or will Mourinho choose to try and make it work. (Deserved red card for Vinicius now reflecting after the game, but it is just so unlucky and partly Vinicius' fault that these moments happen to only him.)`,
    // AS Roma 3-4 Real Madrid, Champions League Matchday 2, Oct 14 2026
    "rm-roma-2026-10-14": `AS Roma vs Real Madrid
Champions League matchday 2

Real Madrid does it again. From 3-1 at the 82nd minute in favor of Roma to 3-4 in the 90th minute for the win. Hardly fought win by the substitutions. I did not like the Vinicius and Bellingham, the defense was struggling a lot against a team that Real Madrid should not struggle against. Great substitutions by Mourinho, Endrick showed that he can play at Real Madrid just needs more minutes, Espi always there to score, and Rudiger with the goal to seal the win off. This game shows the importance of set pieces, having players such as Espi, Rudiger, Tchouameni and Bellingham who can score from crosses. It is never good for a team to struggle like this, but if you do its good to know that the team can comeback. Hopefully this leads to learning in the future games to always show your best.`,

    // Real Madrid 4-1 Sevilla, La Liga Matchday 9, Oct 18 2026
    "rm-sevilla-2026-10-18": `Real Madrid 4-1 Sevilla
La Liga matchday 9

Arda Guler y Diomande son un jugon. Great first half by Arda Guler and great 1st half and second half by Diomande. Guler's goal is a magical goal, the way the ball goes in, only a top player can score a goal like that. Mbappe's goal also an amazing goal, the way he turns while having control of the ball, and he scores using "la croqueta" great goal. Diomande who is the player of the match in my opinion, the way he gets the ball and shoots the ball at that speed, great goal and shows a lot, the 140 million are still not worth but it is a start. Now Mourinho will have to decide who plays on the left Vinicius or Diomande. Diomande is playing much better at the moment, but it is difficult for many coaches to bench a player with hierarchy. Today the Real Madrid stand displayed a sign stating "No es futbol son Tebas y Negreira" It is not football, it is Tebas and Negreira. This is after Tebas compared RMTV to a dictatorship political regime use of media. Also, following a statement by UEFA in which they have received documents provided by Real Madrid over the Negreira case related to the investigation on FC Barcelona.`,

    // Real Madrid 4-1 RB Leipzig, Champions League Matchday 3, Oct 21 2026
    "rm-leipzig-2026-10-21": `Real Madrid 4-1 RB Leipzig
Champions League Matchday 3

Good goal by Bernardo Silva to open the score in the 43rd minute. Arda Guler again scoring, has to be in the right position for the goal. Mbappe great goal in the 83rd, the way the ball curves to get into the net, we know Mbappe can score these goals hundreds of times, we need this in El Clasico. The goal from Yan Diomande wow, the cross from Brahim was good, but the way he shoots the ball with that speed with the goalkeeper having no chance. Yan Diomande reminds me of early Vinicius being able to dribble, but he is even better than early Vinicius, he can score a lot of goals especially from distance. El Clasico should be played with Diomande and Mbappe in attack with Bellingham, and Arda Guler for support.`,

    // Barcelona 1-2 Real Madrid, La Liga Round 10, Oct 25 2026 (El Clasico, Spotify Camp Nou)
    "rm-barcelona-2026-10-25": `Barcelona vs Real Madrid
La Liga Round 10
El Clasico.
What a masterclass by Mourinho, he read the match much better Hansi Flick and it was seen throughout the game. Mourinho kept the changes of having Valverde at right back and Diomande on the left, which opened for a Tchouameni and Bernardo Silva double pivot. Very happy for Bernardo he gave so much defensively for the team being able to pressure where others did not. In the first half the match was fairly equal with chances from both sides. I keep liking the way Diomande plays, he shows a lot of courage with the ball and he keeps trying. The first goal of Real Madrid comes from a run into the space by Diomande who does a low cross which reaches Gerard Martin (Barcelona defender) who mistakenly passes the ball to Mbappe who accidentally scores. This was a great start as people (neutrals and Barcelona fans) didn't discuss if Real Madrid or Barcelona would win, it was about by how much will Barcelona win over Real Madrid. The second half was mostly by Barcelona, Barcelona scored from a corner and in the play Pedri passes the ball to Raphinha who scores. After this Barcelona would have a chance with a header by Gerard Martin, but Lunin would save it. Lunin is the best goalkeeper to have on the bench, he is calm and when he needs to play he usually does a great job, really happy for his performance. Real Madrid would score from a great play by Bellingham who would pass the ball to Camavinga, Camavinga would pass the ball to Arda Guler on the wing, Camavinga would run into the space and Arda Guler would give a great trivela pass. Camavinga would take the ball and pass the ball into the goal which Mbappe would score to make it 2-1. Great win by Real Madrid which shows a stronger team on and off the pitch compared to a month ago. Hopefully this leads to trophies in May, this is an important win for the new Mourinho Era.`,

    // Racing Santander 0-3 Real Madrid, La Liga Matchday 11, Nov 1 2026 (El Sardinero)
    "rm-racing-2026-11-01": `Racing Santander vs Real Madrid
La Liga Round 11

Real Madrid wins with 3 goals and conceding 0 in the first half and keeping the score the same throughout the second half. Real Madrid opened the score with a penalty on Mbappe, which honestly was the wrong call from the referee. Even with the defender putting his arm around Mbappe, it isn't an action that would make Mbappe fall the way he did. In the 21st minute Bellingham would score from a pass from Guler through the space formed by the Racing defenders. In the 36th minute Real Madrid would score the third goal from an amazing volley from Yan Diomande.`,

    // AEK Athens 2-3 Real Madrid, Champions League Matchday 4, Nov 4 2026 (Allwyn Arena)
    "rm-aek-2026-11-04": `AEK Athens vs Real Madrid
Champions League Round 4

Not the best game by Real Madrid, but it ends with a win. Real Madrid would concede in the 12th minute, I think that in this moment both center backs do not back up Cucurella at all which leads to the goal. Mourinho chose to start Rudiger and Militao which are currently the substitution center backs, rotating made the game more difficult for a game in which Real Madrid should not struggle as much as the team did. With an assist from Cucurella, and a Bellingham goal de tacon, would score an amazing goal for the 1-1. AEK Athens would score in the 75th minute, but Mbappe would equal the score in the 78th assisted by a low cross into the small box from Dumfries. In the 92nd minute when everything seemed like a draw, Valverde would score a brace which we have seen countless of times and he is always able to score goals like these. I don't understand if Vinicius' performance is a mental thing affecting him. Like the difference between the current Vinicius and Vinicius 23/24 is a crazy change from a talented player as him. What I think is the tries less and less, he used to fail often but he would try every time to dribble past players and shoot, now he fails the same if not more and tries less. Hope he returns to his top level and competes with Diomande and Guler for the starting XI which is healthy for the team.`,

    // Valencia 0-3 Real Madrid, La Liga Matchday 12, Nov 7 2026 (Mestalla)
    "rm-valencia-2026-11-07": `Valencia vs Real Madrid
La Liga Round 12

Correct game from Mourinho's Real Madrid, Valencia and Mestalla also did their correct game, the game they do anytime Real Madrid causing polemics more than chances of scoring. Valverde would score a brace again in the 28th minute, Guler would score in the 36th minute, and Mbappe with a good goal in the 75th. All of Mestalla chants and the actions by Pablo "Masfeo" show why their club hasn't progressed in the past 4 seasons. Really happy for Guler's performance throughout the season showing himself as a clear piece of Mourinho's Real Madrid. Good thing Vinicius isn't playing due to suspension because this game could have ended in another way due to how Mestalla sadly affects his mental. Mourinho showing a better side of Real Madrid in away games, compared to the first month and half of the season. Now hoping that somehow both Barcelona and Atletico Madrid both lose somehow tomorrow. (Preferably the always 3rd Atletico Madrid winning against Barca leaving Real Madrid and Barca on 30 points.)`,

    // Real Madrid 2-1 Celta Vigo, La Liga Matchday 13, Nov 21 2026 (Bernabéu)
    "rm-celta-2026-11-21": `Real Madrid 2-1 Celta Vigo
La Liga Round 13
ESPInazo, DON Carlos Espi does it again as a super sub winning the 3 points for Real Madrid. Pablo Duran would score for Celta de Vigo in the 6th minute, the goal would happen due to a big space on the right favoring a through pass for Swedberg. Swedberg with a good assist which leaves Duran to tap in the ball. The first half for Real Madrid was poor, possession, sometimes lost which led to more chances for Celta de Vigo. Mbappe would miss a penalty which was weird because it felt like he switched last second on where to shoot and ended up skying it. Again Mourinho shows good substitutions that change the game when it isn't going like wanted. On the 57th minute Vinicius who had a good international break with Brazil, Valverde/Cucurella to prevent any other chances as the defense was not doing too well, Endrick who showed a lot of hunger almost scoring, and Carlos Espi who is given the chance after a long time to play. In the 66th minute, Guler passes the ball to Vinicius who needs to demonstrate, well he runs with the ball, passes it to Mbappe who quickly passes it to Bellingham, and Bellingham shoots it to equal the score. In the 85th minute near the edge of the box Bellingham passes the ball to Vini who looks for Espi with a nice cross, Espi's header is saved but he is able to score from the deflection. 2-1 Real Madrid win thanks to this team being able to fight against the trouble it's been facing to score sometimes against "low block" teams. Really happy for Vini's game who will likely be starting next Champions League game against PSV, and this competition between Vini, Guler, and Diomande is really healthy for their progression throughout the rest of the season.`,

    // Real Madrid 5-1 PSV Eindhoven, Champions League Matchday 5, Nov 24 2026 (Bernabéu)
    "rm-psv-2026-11-24": `Real Madrid 5-1 PSV Eindhoven
Champions League Matchday 5

2 sides of the same coin.

1st half: DISASTER
Real Madrid was not able to find their game, as stated by Mourinho after the game SOMETHING WAS NOT RIGHT. Nothing was going Real Madrid's way against an "accessible" team (all games have to be played and there can be surprises). Tchouameni would commit a penalty in the 31st minute and Perisic scores from the penalty spot. The Militao and Rudiger center back duo was kind of weird and felt like it led to more chances for PSV. No Bellingham in the starting XI, with Guler in the middle, Diomande on the right, Vinicius on the left, and Mbappe in the middle. My conclusion from this first half is that Real Madrid  can't play with 3 forwards, Real Madrid lose too much in the formation of plays and lose pressure when the team doesn't have the ball.

2nd half: BEST HALF OF The Second Mourinho Era

Literally such a different team it felt, and it was. Mourinho Changed Militao and Rudiger for Huijsen and Konate, and Bellingham for Tchouameni at the start of the second half. Real Madrid now could hold the ball for longer and actually do something with it. In the 49th minute minute Real Madrid would score with a really nice shot by Valverde. I'm rewatching the clip right now...There is NO MIDFIELDER like Jude Bellingham he is the best in the world without discussion. The volley he scores in the 60th minute nobody scores that it's insane how he even attempts it, 2 kick ups and a beautiful volley just WOW. From this point it felt as a controlled game from Real Madrid. Mbappe would score the 3-1 through a pass by Arda Guler who makes the most out of the bad pass by the PSV defender, Mbappe scores the goal he has to score as a striker and really good for him. In the 84th minute Brahim finds Mbappe running on the space, Mbappe out out paces the PSV center back and dribbles past the goalkeeper to score. 4-1 now, but number 7 needed his goal too. 87th minute, Bellingham finds Vinicius who headers the ball correctly to position himself towards the goal, and he gets his goal which hopefully leads to many more in the future. Amazing from Bellingham, completely changed the game. Mourinho probably now sees how both Bellingham and Arda Guler surprisingly both need to be in the starting XI for Champions League/other important games. Mbappe and Bellingham should have their spot secured, and in my opinion Arda Guler should too, but he might not and then it's between Diomande or Vinicius. Hierarchy wise Mourinho will most likely choose Vinicius. No matter what Mourinho has made Real Madrid a better team compared to last season, and hopefully the positive streak of games translates to titles. Real Madrid are currently first in  the Champions League table. Real Madrid can only draw 1 game out of the remaining games to secure 2nd place which would secure a knockout stage with all 2nd legs at the Bernabeu. The main threat right now is, injuries which can happen at any point and  hurt a team badly as seen by Bayern and PSG, losing games in a dumb way in La Liga which hurt rhythm and ultimately lose the team the league. The next starting XI will show a lot from Mourinho and his plans.`,

    // Real Madrid 1-2 Alavés, La Liga Matchday 14, Nov 28 2026 (Bernabéu)
    "rm-alaves-2026-11-28": `Real Madrid 1-2 Alaves
La Liga Round 14
I don't understand the reason for Brahim starting besides something being in his contract/rotations which can be understandable. Really poor performance by Huijsen as he is part of the cause for both goals especially the first one. Arda plays much better when he is able to create rather keeping possession, but still a good performance from him. Tchouameni with a poor performance. Vinicius played bad, he was even moved to the right when Diomande was on the pitch. Mbappe played bad besides when he scored. Espi is seen as the savior but, when he doesn't get that many chances besides the header on the post, which maybe if he had more minutes. Endrick did not play and Mourinho still wants to keep him instead of loaning him, I don't understand why Brahim plays over him. Overall, Real Madrid is like a coin you flip it and win with 3-4 goals, or flip it and lose points or barely win. It has been this way for 3 seasons which means you will not win the league. Right now Barcelona is 6 points away even with winning El Clasico. Real Madrid doesn't depend on itself anymore to win the league which is clearly not good. The fix in my opinion even though I love Vinicius is to sell him, maybe even offer him to PSG because Mbappe and Vinicius can't play together on the same team. Very rarely will both of them succeed and Real Madrid has suffered from it the past 2 seasons with 0 trophies. Alaves may seem like a small obstacle but every point matters against Barcelona. Anytime they get scored on in the league they win by 4-5 goals (27 more goals scored compared to Real Madrid.) They don't drop points and if you do it's impossible as they will take the advantage. Overall, I think that especially for these low block teams, remove either Vinicius or Mbappe (and it should be Vini) who cause a lot of spaces for teams to counter attack. Also Huijsen has to learn from his mistakes, in the first goal you can't pass the ball while falling it's unacceptable. The red card from Bellingham is him searching for a last resort, clear dive and a red card for the second yellow. Now without Bellingham it will be even more difficult in attack. What Vini and Mbappe do when they are on the wing is that they do a cross, and there is never anyone there unless it's Bellingham. Vini is not going to run in there, and Mbappe as the striker stays outside of the box for a shot instead of looking for the tap in. All those crosses lead to nothing unless Bellingham or Espi try and Espi doesn't get minutes.`,

    // Real Sociedad 0-4 Real Madrid, La Liga Matchday 23 (played early, Wed Dec 2 2026, Anoeta)
    "rm-sociedad-2026-12-02": `Real Sociedad 0-4 Real Madrid
La Liga Round 23 (due to super cup game)
A bit of the same again. A poorly played 1st half not because Real Madrid played bad just because there was no goal. It happens more and more often for Real Madrid to not score in the 1st half and comeback stronger in the second, but what happens if the strong second half doesn't happen? Personally I never liked the idea formed during 21/22 and 23/24 to comeback because even though it's exciting it's also not beneficial to have to comeback in the first place. Then Real Madrid find a goal through Camavinga who played nicely this game. Then from there all of the goals happen since the opposing team is forced to attack instead of using a low block which opens for more goals for Real Madrid. Lastly, what a gem Arda Guler is, he is unlucky that he is the sub of the best in his position if not he likely starts as a attacking midfielder in any team in the world.`,

    // Athletic Club 1-1 Real Madrid, La Liga Matchday 15, Dec 6 2026 (San Mamés)
    "rm-athletic-2026-12-06": `Athletic Club 1-1 Real Madrid
La Liga Round 15
THE LEAGUE IS OVER IN DECEMBER... Real Madrid have lost the league in December to Barcelona. Real Madrid are currently 8 points away from Barcelona which means that Barcelona would have to lose 3 times and Real Madrid win all of the rest of league games to win the league. Real Madrid only play Barcelona once more, which means the league isn't on Real Madrid's hands anymore. The worse thing is that it's way more likely for Real Madrid to drop points again than for Barca in the next 10 games. It's really difficult to compete against them it's the truth, they may even go behind one or 2 goals and score 4-5 goals to win a game. Really bad red card by Tchouameni no point at all. Vini, please leave. I love you, but you have to leave Vinicius and Mbappe in the same squad DOES NOT WORK. You need a "STRIKER" like Benzema or a killer striker for crosses. Anytime either Vini or any player crosses the ball low there is nobody there and unless it's Bellingham nobody for high one either. Now you have to stick to Mbappe. Another thing Mbappe and Espi play at the same time to score one more goal for the win. Why is "ESPI" playing on the left???? Dude is the slowest guy ever on the run, why is Mbappe not on the left and Espi playing for headers in the middle??? Like what is Mbappe doing. Madridistas ask for Haaland (due to the charges presented against Man City) what is he going to play left wing also? Like I understand that Mbappe sees himself strictly as a striker, but why force it when it makes way more sense to play on the left.`
};

/* ---- REAL MADRID MATCH PHOTOS (manually maintained, one per match) -------
   A single header photo shown at the very top of a match's synopsis in the
   modal — the "action shot" for that write-up. Same idea as
   RM_MATCH_SYNOPSES/RM_MATCH_LINEUPS: keyed by the SAME ESPN match ID, so
   it travels with that match's popup automatically.

   HOW TO USE THIS after a match:
     1. Upload the photo directly into the images/ folder (same folder as
        kroos-modric.jpg etc — no matches/ subfolder; lowercase, hyphenated
        filename is the safest habit, since GitHub Pages is case-sensitive).
     2. Add one line below: "matchId": "images/file.webp"
     3. Save, commit, push. No other code changes needed — buildLineupHtml/
        openMatchModal render it automatically for that match's popup.
   A match with no entry here just shows no photo — nothing breaks.
   ---------------------------------------------------------------------- */
const RM_MATCH_PHOTOS = {
    "401882912": "images/espi-vs-espanyol.webp",
    "401882919": "images/mbappe-vs-real-sociedad.webp",
    "401882899": "images/bellingham-vs-malaga.jpg",
    "401882894": "images/mbappe-vs-betis.webp",
    "rm-inter-2026-09-08": "images/real-madrid-vs-inter.jpg",
    "rm-rayo-2026-09-12": "images/real-madrid-vs-rayo.jpg",
    "rm-elche-2026-09-15": "images/mbappe-vs-elche.jpg",
    "rm-atletico-2026-09-20": "images/atletico-vs-real-madrid.jpg",
    "rm-villarreal-2026-10-10": "images/real-madrid-vs-villarreal.jpg",
    "rm-roma-2026-10-14": "images/espi-vs-roma.webp",
    "rm-sevilla-2026-10-18": "images/guler-vs-sevilla.webp",
    "rm-leipzig-2026-10-21": "images/mbappe-guler-vs-leipzig.webp",
    "rm-barcelona-2026-10-25": "images/mbappe-vs-barcelona.webp",
    "rm-racing-2026-11-01": "images/mbappe-vs-racing.webp",
    "rm-aek-2026-11-04": "images/real-madrid-vs-aek.webp",
    "rm-valencia-2026-11-07": "images/valencia-vs-real-madrid.webp",
    "rm-celta-2026-11-21": "images/espi-vs-celta.webp",
    "rm-psv-2026-11-24": "images/bellingham-vs-psv.webp",
    "rm-alaves-2026-11-28": "images/real-madrid-vs-alaves.webp",
    "rm-sociedad-2026-12-02": "images/guler-vs-real-sociedad.webp",
    "rm-athletic-2026-12-06": "images/huijsen-vs-athletic.webp"
};

/* ---- REAL MADRID PLAYER PHOTOS (manually maintained, add once per player) ---
   Register a player's headshot ONCE here and it applies automatically to
   every lineup entry that uses that exact name — past matches and future
   ones — so adding a new match's XI below never means re-uploading a photo
   for someone you've already added.

   HOW TO USE:
     1. Upload a headshot to images/players/ (any consistent filename is
        fine — lowercase surname is the easiest habit, e.g. "mbappe.jpg").
     2. Add one line below: "Exact Name": "images/players/file.jpg" — the
        name must match the "name" field you use in RM_MATCH_LINEUPS below
        EXACTLY (same accents/capitalization), or it won't match.
     3. Save, commit, push. No other code changes needed.
   A player with no entry here just shows their number in a plain circle
   instead of a photo — nothing breaks if you haven't gotten to them yet.
   ---------------------------------------------------------------------- */
const RM_PLAYER_PHOTOS = {
    // "Mbappé": "images/players/mbappe.jpg",
};

/* ---- REAL MADRID MATCH LINEUPS (manually maintained, one per match) ------
   Same idea as RM_MATCH_SYNOPSES right above — keyed by the SAME ESPN match
   ID, so a match's Starting XI (and bench) travels with its synopsis and
   renders together with it inside that match's popup, instead of living in
   one always-on "current XI" box the way it used to.

   HOW TO UPDATE THIS after a match — send Claude the XI + bench and this
   gets filled in, or do it by hand:
     1. Find the match's ID — same one RM_MATCH_SYNOPSES uses (the
        "Match write-up coming soon" hint (hover it for the match ID) under a finished
        match with no synopsis tells you this).
     2. Add an entry: "formation" (just a label), "players" (exactly 11
        starters), "bench" (as many substitutes as you want listed — an
        empty array [] is fine if you don't want a bench shown).
     3. posClass must be one of: pos-gk, pos-lb, pos-lcb, pos-rcb, pos-rb,
        pos-ldm, pos-rdm, pos-cam, pos-lw, pos-rw, pos-st — each is a fixed
        spot on the pitch, so pick whichever of the 11 reads closest to
        where that player actually lined up.
     4. Photos are separate — see RM_PLAYER_PHOTOS above.
   ---------------------------------------------------------------------- */
const RM_MATCH_LINEUPS = {
    // Espanyol 1-2 Real Madrid, La Liga Round 2, Aug 22 2026. Carreras and
    // Güler started (not the usual Cucurella/Diomandé) per Braulio's
    // synopsis above; bench below is only the 3 subs actually named in
    // that synopsis (Cucurella + Diomandé on ~64', Carlos Espí on ~80')
    // — not a full matchday squad, since the rest wasn't given. Numbers
    // checked against Real Madrid's published 2026/27 squad numbers.
    "401882912": {
        formation: "4-2-1-3",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Valverde", number: 8, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Cucurella", number: 17 },
            { name: "Diomandé", number: 25 },
            { name: "Carlos Espí", number: 19 }
        ]
    },
    // Real Madrid 4-1 Real Sociedad, La Liga Round 1, Aug 26 2026. Same
    // starting XI as the Espanyol match per Braulio's synopsis above; bench
    // is the 4 subs actually used in the game (Bellingham/Camavinga and
    // Güler/Brahim Díaz both swapped at 78', Vinícius/Diomandé at 84',
    // Bernardo Silva/Carlos Espí at 86'). Numbers checked against Real
    // Madrid's published 2026/27 squad numbers.
    "401882919": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Valverde", number: 8, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Camavinga", number: 6 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Diomandé", number: 25 },
            { name: "Carlos Espí", number: 19 }
        ]
    },
    // Real Madrid 4-0 Malaga, La Liga Round 3, Aug 30 2026. Five changes
    // from the Real Sociedad XI per Braulio's synopsis above (Trent,
    // Rüdiger and Cucurella all made their full debuts; Brahim Díaz started
    // over Güler). Sourced from LaLiga.com's official lineup for this match
    // since Braulio's write-up doesn't list the full XI. Bench is LaLiga's
    // full published matchday squad. Numbers checked against Real Madrid's
    // published 2026/27 squad numbers.
    "401882899": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Rüdiger", number: 22, posClass: "pos-rcb" },
            { name: "Trent", number: 12, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Brahim Díaz", number: 21, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Konaté", number: 16 },
            { name: "Dumfries", number: 24 },
            { name: "Carreras", number: 18 },
            { name: "Güler", number: 15 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Carlos Espí", number: 19 },
            { name: "Diomandé", number: 25 }
        ]
    },
    // Real Betis 1-0 Real Madrid, La Liga Matchday 4, Sep 4 2026. Sourced
    // from Real Madrid's own official lineup announcement (realmadrid.com)
    // and cross-checked against Fotmob's match center. Camavinga/Valverde
    // returned as the double pivot with Güler on the right (matches
    // Braulio's synopsis above naming both as starters). Subs used in the
    // match: Bernardo Silva for Camavinga, Trent for Dumfries, Diomandé for
    // Güler. Bench below is the full published matchday squad; numbers
    // checked against Real Madrid's published 2026/27 squad numbers.
    "401882894": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Javi Navarro", number: 31 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Diomandé", number: 25 },
            { name: "Cestero", number: 29 },
            { name: "Mario Rivas", number: 33 },
            { name: "Sergio Martínez", number: 38 }
        ]
    },

    // Real Madrid 2-1 Inter Milan, Champions League Matchday 1, Sep 8 2026. XI + bench are Real Madrid's own official
    // lineup announcement (realmadrid.com); Inter's match center lists the shape as 4-3-3. Bench is the full 11 named
    // on the matchday squad (substitutions used aren't tracked here).
    "rm-inter-2026-09-08": {
        formation: "4-3-3",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Valverde", number: 8, posClass: "pos-ldm" },
            { name: "Trent", number: 12, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Brahim Díaz", number: 21, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Sergio Mestre", number: 26 },
            { name: "Endrick", number: 9 },
            { name: "Tchouaméni", number: 14 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Rüdiger", number: 22 },
            { name: "Diomandé", number: 25 },
            { name: "Thiago", number: 27 },
            { name: "Cestero", number: 29 },
            { name: "Mario Rivas", number: 33 }
        ]
    },

    // Real Madrid 4-1 Rayo Vallecano, La Liga Matchday 5, Sep 12 2026. Official XI + bench from realmadrid.com.
    // Diomandé's first start for Real Madrid. Subs used (per EFE's match sheet): Camavinga for Valverde 46',
    // Tchouaméni for Bernardo Silva 69', Güler for Diomandé 72', Cucurella for Vinícius 89'.
    "rm-rayo-2026-09-12": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Rüdiger", number: 22, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Valverde", number: 8, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Asencio", number: 2 },
            { name: "Huijsen", number: 4 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Tchouaméni", number: 14 },
            { name: "Güler", number: 15 },
            { name: "Cucurella", number: 17 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Elche 2-3 Real Madrid, La Liga Matchday 6, Sep 15 2026. Official XI + bench from realmadrid.com. Carlos Espí and
    // Endrick came on late (per AFP); the full list of subs used isn't tracked here.
    "rm-elche-2026-09-15": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Trent", number: 12, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Güler", number: 15, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Asencio", number: 2 },
            { name: "Bellingham", number: 5 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Atlético Madrid 2-1 Real Madrid, La Liga Matchday 7, Sep 20 2026. Official XI + bench from realmadrid.com.
    // Huijsen was sent off at 52' (left the XI with 10 men).
    "rm-atletico-2026-09-20": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Asencio", number: 2 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Diomandé", number: 25 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 1-0 Villarreal, La Liga Matchday 8, Oct 10 2026. Official XI + bench from realmadrid.com. Diomandé on
    // the left and Güler on the right, per Braulio's write-up; Vinícius started on the bench and came on for Trent at 52'.
    "rm-villarreal-2026-10-10": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Rüdiger", number: 22, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Trent", number: 12, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Sergio Mestre", number: 26 },
            { name: "Camavinga", number: 6 },
            { name: "Vinícius Jr", number: 7 },
            { name: "Endrick", number: 9 },
            { name: "Cucurella", number: 17 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // AS Roma 3-4 Real Madrid, Champions League Matchday 2, Oct 14 2026. Official XI + bench from realmadrid.com.
    // Güler and Endrick came on at 59' (for Dumfries and Vinícius), Bernardo for Tchouaméni at 70', Carreras and Espí
    // at 78' (for Cucurella and Diomandé).
    "rm-roma-2026-10-14": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Rüdiger", number: 22, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Valverde", number: 8, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Sergio Mestre", number: 26 },
            { name: "Huijsen", number: 4 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Güler", number: 15 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 4-1 Sevilla, La Liga Matchday 9, Oct 18 2026. Official XI + bench from realmadrid.com.
    // Valverde moved to right-back with Güler next to Tchouaméni in the double pivot (per the match reports);
    // Vinícius was suspended. Camavinga came on for Güler at 70', Militão returned at 85' after a long injury.
    "rm-sevilla-2026-10-18": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Güler", number: 15, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Endrick", number: 9, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Javi Navarro", number: 31 },
            { name: "Militão", number: 3 },
            { name: "Camavinga", number: 6 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 4-1 RB Leipzig, Champions League Matchday 3, Oct 21 2026. Official XI + bench from realmadrid.com.
    // Diomandé and Cucurella came on at 70' (for Vinícius and Carreras), Brahim for Güler at 78'; Endrick at 88'.
    "rm-leipzig-2026-10-21": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Rüdiger", number: 22, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Militão", number: 3 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Tchouaméni", number: 14 },
            { name: "Konaté", number: 16 },
            { name: "Cucurella", number: 17 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Dumfries", number: 24 },
            { name: "Diomandé", number: 25 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Barcelona 1-2 Real Madrid, La Liga Matchday 10, Oct 25 2026. XI + bench per SI / calciomercato match sheets.
    // Valverde (injured) came off for Dumfries at 62', Bernardo Silva for Camavinga at 80', Güler and Diomandé for
    // Trent and Espí at 90+4'. Lunin started in goal. Sources disagree on which pivot sat left/right; Tchouaméni/Silva here.
    "rm-barcelona-2026-10-25": {
        formation: "4-2-3-1",
        players: [
            { name: "Lunin", number: 13, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Sergio Mestre" },
            { name: "Militão", number: 3 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Racing Santander 0-3 Real Madrid, La Liga Matchday 11, Nov 1 2026. XI + bench per realmadrid.com's official
    // "Once inicial" page. Trent started at right-back (Valverde was out). Güler and Diomandé on the wings follows the
    // earlier lineups; the official list doesn't give left/right.
    "rm-racing-2026-11-01": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Trent", number: 12, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Militão", number: 3 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // AEK Athens 2-3 Real Madrid, Champions League Matchday 4, Nov 4 2026. XI per realmadrid.com's official page;
    // bench per the match sheets (Lunin, Mestre, Huijsen, Valverde, Endrick, Trent, Konaté, Carreras, Espí, Brahim,
    // Thiago, Sergio Martínez). Valverde came on for Diomandé (67'), Espí for Bellingham (86'). Vinícius captained.
    // Sources disagree on which wing each of Vinícius/Diomandé played; Vinícius left (Mourinho calls him the natural left winger).
    "rm-aek-2026-11-04": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Rüdiger", number: 22, posClass: "pos-lcb" },
            { name: "Militão", number: 3, posClass: "pos-rcb" },
            { name: "Dumfries", number: 24, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Huijsen", number: 4 },
            { name: "Valverde", number: 8 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Konaté", number: 16 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Thiago", number: 27 },
            { name: "Sergio Martínez", number: 38 }
        ]
    },

    // Valencia 0-3 Real Madrid, La Liga Matchday 12, Nov 7 2026. XI + bench per realmadrid.com's official "Once inicial"
    // page. Vinícius was suspended. Valverde at right-back; Endrick for Bernardo, Camavinga for Güler (84') and
    // Brahim for Diomandé came on in the second half.
    "rm-valencia-2026-11-07": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Militão", number: 3 },
            { name: "Camavinga", number: 6 },
            { name: "Endrick", number: 9 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 2-1 Celta Vigo, La Liga Matchday 13, Nov 21 2026. XI per the confirmed lineup (Courtois captain); bench = the
    // 12 listed on the match sheet. Subs per Foot Mercato's match events: Valverde (for Bernardo), Cucurella (for Carreras) and
    // Vinícius (for Trent) on at 57'; Endrick for Diomandé (71'); Espí for Camavinga (79'). Güler played all 90.
    // Wing sides follow the pre-match reports (Diomandé left, Güler right); Foot Mercato labels the shape 4-1-4-1.
    "rm-celta-2026-11-21": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Carreras", number: 18, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Trent", number: 12, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Diomandé", number: 25, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Güler", number: 15, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Militão", number: 3 },
            { name: "Valverde", number: 8 },
            { name: "Endrick", number: 9 },
            { name: "Tchouaméni", number: 14 },
            { name: "Vinícius Jr", number: 7 },
            { name: "Cucurella", number: 17 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Rüdiger", number: 22 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 5-1 PSV Eindhoven, Champions League Matchday 5, Nov 24 2026. XI per the confirmed lineup (Goal.com / Foot Mercato);
    // bench = the official 23-man squad list on realmadrid.com minus the XI (Endrick was left out of the squad). Half-time triple change:
    // Bellingham for Tchouaméni, Huijsen for Militão, Konaté for Rüdiger. Brahim came on before Mbappé's 84' goal.
    "rm-psv-2026-11-24": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Rüdiger", number: 22, posClass: "pos-lcb" },
            { name: "Militão", number: 3, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Tchouaméni", number: 14, posClass: "pos-ldm" },
            { name: "Bernardo Silva", number: 20, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-cam" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Huijsen", number: 4 },
            { name: "Bellingham", number: 5 },
            { name: "Camavinga", number: 6 },
            { name: "Trent", number: 12 },
            { name: "Konaté", number: 16 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Madrid 1-2 Alavés, La Liga Matchday 14, Nov 28 2026. XI per the EFE/Europa Press match sheet (Courtois; Valverde, Konaté, Huijsen,
    // Cucurella; Tchouaméni, Güler, Brahim, Bellingham, Vinícius; Mbappé). Pivot = Tchouaméni + Güler (Güler dropped deeper, per the match
    // report), Brahim on the right flank (Foot Mercato), Vinícius left, Bellingham central. Subs: Bernardo Silva for Tchouaméni and Diomandé
    // for Brahim at half-time (46'), Espí for Güler (60'). Bench = the official 23-man squad list on realmadrid.com minus the XI
    // (Endrick injured — adductor; Trent, Asencio and Rodrygo not in the squad). Mendy's number (23) is from memory, not the squad list.
    "rm-alaves-2026-11-28": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Konaté", number: 16, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Güler", number: 15, posClass: "pos-ldm" },
            { name: "Tchouaméni", number: 14, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Brahim Díaz", number: 21, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Militão", number: 3 },
            { name: "Camavinga", number: 6 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Rüdiger", number: 22 },
            { name: "Mendy", number: 23 },
            { name: "Dumfries", number: 24 },
            { name: "Diomandé", number: 25 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Real Sociedad 0-4 Real Madrid, La Liga Matchday 23 (played early), Dec 2 2026, Anoeta. XI + bench = realmadrid.com "Onces iniciales" page
    // (Courtois; Valverde, Rüdiger, Huijsen, Cucurella; Tchouaméni, Camavinga; Güler, Diomandé, Vinícius; Mbappé). Double pivot = Camavinga +
    // Tchouaméni, Diomandé down the right (EFE), Güler behind Mbappé, Vinícius left. Subs: Bernardo for Güler and Dumfries for Diomandé (80'),
    // Militão for Huijsen, Carreras for Cucurella and Espí for Mbappé (83'). Bellingham was not in the matchday squad.
    "rm-sociedad-2026-12-02": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Rüdiger", number: 22, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Tchouaméni", number: 14, posClass: "pos-rdm" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-lw" },
            { name: "Güler", number: 15, posClass: "pos-cam" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Mbappé", number: 10, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Mestre", number: 26 },
            { name: "Militão", number: 3 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Mendy", number: 23 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    },

    // Athletic Club 1-1 Real Madrid, La Liga Matchday 15, Dec 6 2026, San Mamés. XI + bench = realmadrid.com line-up page (Courtois; Valverde,
    // Rüdiger, Huijsen, Cucurella; Tchouaméni, Camavinga; Güler, Bellingham, Diomandé; Vinícius). Mbappé started on the bench (muscle discomfort
    // per reports) so Vinícius led the line; Güler on the left wing (realmadrid.com report), Diomandé right. Tchouaméni sent off 33'. Subs:
    // Mbappé for Vinícius and Dumfries for Güler (71'), Espí for Diomandé (88').
    "rm-athletic-2026-12-06": {
        formation: "4-2-3-1",
        players: [
            { name: "Courtois", number: 1, posClass: "pos-gk" },
            { name: "Cucurella", number: 17, posClass: "pos-lb" },
            { name: "Huijsen", number: 4, posClass: "pos-lcb" },
            { name: "Rüdiger", number: 22, posClass: "pos-rcb" },
            { name: "Valverde", number: 8, posClass: "pos-rb" },
            { name: "Camavinga", number: 6, posClass: "pos-ldm" },
            { name: "Tchouaméni", number: 14, posClass: "pos-rdm" },
            { name: "Güler", number: 15, posClass: "pos-lw" },
            { name: "Bellingham", number: 5, posClass: "pos-cam" },
            { name: "Diomandé", number: 25, posClass: "pos-rw" },
            { name: "Vinícius Jr", number: 7, posClass: "pos-st" }
        ],
        bench: [
            { name: "Lunin", number: 13 },
            { name: "Militão", number: 3 },
            { name: "Endrick", number: 9 },
            { name: "Mbappé", number: 10 },
            { name: "Trent", number: 12 },
            { name: "Carreras", number: 18 },
            { name: "Carlos Espí", number: 19 },
            { name: "Bernardo Silva", number: 20 },
            { name: "Brahim Díaz", number: 21 },
            { name: "Mendy", number: 23 },
            { name: "Dumfries", number: 24 },
            { name: "Thiago", number: 27 }
        ]
    }
};

/* ---- REAL MADRID MATCH INFO (manually maintained, one per match) ---------
   Core match facts — score, competition, venue, kickoff, and the goal
   timeline — for every match that has a synopsis above. This is what
   powers the Match Reports archive page (match-reports.html) and the
   homepage's "Latest Match Report" card, and it renders WITHOUT any live
   ESPN fetch: the old approach (fetch Real Madrid's schedule live, then
   cross-reference it against RM_MATCH_SYNOPSES) kept coming back with
   "No match reports yet" on the live site even though the data was all
   there — same class of bug as the lineups/photos before it, so same
   fix: hand-kept and rendered directly, guaranteed to work regardless of
   network conditions in the visitor's browser.

   HOW TO ADD A NEW MATCH after writing its synopsis above:
     1. Same key as RM_MATCH_SYNOPSES/RM_MATCH_LINEUPS/RM_MATCH_PHOTOS. Newer
        entries use readable keys like "rm-rayo-2026-09-12" instead of ESPN's
        number — the Real Madrid page finds them by opponent + kickoff date
        (see rmRegistryKeyFor), so the key just has to be unique.
        Optional "competition": "Champions League" (defaults to "La Liga").
     2. "opponent" + "isHome" (true if Real Madrid is the home team).
     3. "rmScore"/"oppScore", "matchday" (number, or omit if unknown),
        "venue", and "rawDate" as a UTC ISO kickoff time — it's formatted
        for display automatically, same as everywhere else on the site.
     4. "events" — as many goal/card entries as you want shown, oldest
        first: { minute: "40'", type: "goal"|"yellow"|"red", team:
        "rm"|"opp", player: "Name", ownGoal / penalty: true (optional) }.
   A match with no entry here just won't appear on the Match Reports page
   or the homepage report card — nothing else breaks.
   ---------------------------------------------------------------------- */
const RM_MATCH_INFO = {
    // Espanyol 1-2 Real Madrid, La Liga Matchday 2, Aug 22 2026, RCDE Stadium
    "401882912": {
        opponent: "Espanyol", isHome: false, rmScore: 2, oppScore: 1,
        matchday: 2, venue: "RCDE Stadium, Cornellà-El Prat",
        rawDate: "2026-08-22T19:30:00Z",
        events: [
            { minute: "9'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "30'", type: "goal", team: "opp", player: "Calatrava" },
            { minute: "90'", type: "goal", team: "rm", player: "Carlos Espí" }
        ]
    },
    // Real Madrid 4-1 Real Sociedad, La Liga Matchday 1 (postponed fixture,
    // played Aug 26 2026), Santiago Bernabéu
    "401882919": {
        opponent: "Real Sociedad", isHome: true, rmScore: 4, oppScore: 1,
        matchday: 1, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-08-26T19:00:00Z",
        events: [
            { minute: "40'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "44'", type: "goal", team: "opp", player: "Sučić" },
            { minute: "60'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "68'", type: "goal", team: "rm", player: "Vinícius Jr" },
            { minute: "80'", type: "goal", team: "rm", player: "Mbappé" }
        ]
    },
    // Real Madrid 4-0 Málaga, La Liga Matchday 3, Aug 30 2026, Santiago Bernabéu
    "401882899": {
        opponent: "Málaga", isHome: true, rmScore: 4, oppScore: 0,
        matchday: 3, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-08-30T15:00:00Z",
        events: [
            { minute: "19'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "26'", type: "goal", team: "rm", player: "A. Herrero", ownGoal: true },
            { minute: "30'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "90+1'", type: "goal", team: "rm", player: "Güler" }
        ]
    },
    // Real Betis 1-0 Real Madrid, La Liga Matchday 4, Sep 4 2026, Estadio
    // La Cartuja (Betis's temporary home while their own stadium is being
    // expanded). Mbappé had a stoppage-time penalty saved by Valles that
    // would have drawn the game level — not logged as an event below since
    // there's no "missed penalty" event type, but it's in Braulio's
    // synopsis above.
    "401882894": {
        opponent: "Real Betis", isHome: false, rmScore: 0, oppScore: 1,
        matchday: 4, venue: "Estadio La Cartuja, Seville",
        rawDate: "2026-09-04T19:00:00Z",
        events: [
            { minute: "81'", type: "goal", team: "opp", player: "Troy Parrott" }
        ]
    },

    // Real Madrid 2-1 Inter Milan, Champions League Matchday 1, Sep 8 2026, Santiago Bernabéu
    "rm-inter-2026-09-08": {
        opponent: "Inter Milan", isHome: true, rmScore: 2, oppScore: 1,
        competition: "Champions League", matchday: 1, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-09-08T19:00:00Z",
        events: [
            { minute: "14'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "23'", type: "goal", team: "rm", player: "Valverde" },
            { minute: "77'", type: "goal", team: "opp", player: "Carlos Augusto" }
        ]
    },
    // Real Madrid 4-1 Rayo Vallecano, La Liga Matchday 5, Sep 12 2026, Santiago Bernabéu
    "rm-rayo-2026-09-12": {
        opponent: "Rayo Vallecano", isHome: true, rmScore: 4, oppScore: 1,
        matchday: 5, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-09-12T19:00:00Z",
        events: [
            { minute: "14'", type: "goal", team: "rm", player: "Mbappé", penalty: true },
            { minute: "17'", type: "goal", team: "rm", player: "Carreras" },
            { minute: "35'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "51'", type: "goal", team: "opp", player: "Camello" },
            { minute: "90+1'", type: "goal", team: "rm", player: "Mbappé" }
        ]
    },
    // Elche 2-3 Real Madrid, La Liga Matchday 6, Sep 15 2026, Estadio Manuel Martínez Valero.
    // The 25' goal was an own goal by Elche keeper Dituro (off Güler's free kick).
    "rm-elche-2026-09-15": {
        opponent: "Elche", isHome: false, rmScore: 3, oppScore: 2,
        matchday: 6, venue: "Estadio Manuel Martínez Valero, Elche",
        rawDate: "2026-09-15T19:30:00Z",
        events: [
            { minute: "25'", type: "goal", team: "rm", player: "Dituro", ownGoal: true },
            { minute: "33'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "71'", type: "goal", team: "opp", player: "Osorio" },
            { minute: "83'", type: "goal", team: "opp", player: "Fer Niño" },
            { minute: "90+1'", type: "goal", team: "rm", player: "Carlos Espí" }
        ]
    },
    // Atlético Madrid 2-1 Real Madrid, La Liga Matchday 7, Sep 20 2026, Riyadh Air Metropolitano
    "rm-atletico-2026-09-20": {
        opponent: "Atlético Madrid", isHome: false, rmScore: 1, oppScore: 2,
        matchday: 7, venue: "Riyadh Air Metropolitano, Madrid",
        rawDate: "2026-09-20T14:15:00Z",
        events: [
            { minute: "52'", type: "red", team: "rm", player: "Huijsen" },
            { minute: "53'", type: "goal", team: "opp", player: "Grimaldo", penalty: true },
            { minute: "59'", type: "goal", team: "opp", player: "Jonathan David" },
            { minute: "89'", type: "goal", team: "rm", player: "Rüdiger" }
        ]
    },
    // Real Madrid 1-0 Villarreal, La Liga Matchday 8, Oct 10 2026, Santiago Bernabéu.
    // Vinícius's goal at ~71' was disallowed by VAR (hair pull in the build-up) and he was sent
    // off — the card is logged below; the disallowed goal isn't, since it didn't count.
    "rm-villarreal-2026-10-10": {
        opponent: "Villarreal", isHome: true, rmScore: 1, oppScore: 0,
        matchday: 8, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-10-10T19:00:00Z",
        events: [
            { minute: "62'", type: "goal", team: "rm", player: "Diomandé" },
            { minute: "74'", type: "red", team: "rm", player: "Vinícius Jr" }
        ]
    },

    // AS Roma 3-4 Real Madrid, Champions League Matchday 2, Oct 14 2026, Stadio Olimpico. Real Madrid scored three
    // late goals, all from corners (Espí 83', Endrick 85', Rüdiger 90').
    "rm-roma-2026-10-14": {
        opponent: "AS Roma", isHome: false, rmScore: 4, oppScore: 3,
        competition: "Champions League", matchday: 2, venue: "Stadio Olimpico, Rome",
        rawDate: "2026-10-14T19:00:00Z",
        events: [
            { minute: "20'", type: "goal", team: "opp", player: "De Roon" },
            { minute: "25'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "51'", type: "goal", team: "opp", player: "Malen" },
            { minute: "57'", type: "goal", team: "opp", player: "Malen" },
            { minute: "83'", type: "goal", team: "rm", player: "Carlos Espí" },
            { minute: "85'", type: "goal", team: "rm", player: "Endrick" },
            { minute: "90'", type: "goal", team: "rm", player: "Rüdiger" }
        ]
    },
    // Real Madrid 4-1 Sevilla, La Liga Matchday 9, Oct 18 2026, Santiago Bernabéu
    "rm-sevilla-2026-10-18": {
        opponent: "Sevilla", isHome: true, rmScore: 4, oppScore: 1,
        matchday: 9, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-10-18T19:00:00Z",
        events: [
            { minute: "30'", type: "goal", team: "rm", player: "Güler" },
            { minute: "37'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "63'", type: "goal", team: "rm", player: "Mbappé", penalty: true },
            { minute: "80'", type: "goal", team: "opp", player: "Manu Bueno" },
            { minute: "82'", type: "goal", team: "rm", player: "Diomandé" }
        ]
    },
    // Real Madrid 4-1 RB Leipzig, Champions League Matchday 3, Oct 21 2026, Santiago Bernabéu
    "rm-leipzig-2026-10-21": {
        opponent: "RB Leipzig", isHome: true, rmScore: 4, oppScore: 1,
        competition: "Champions League", matchday: 3, venue: "Santiago Bernabéu Stadium, Madrid",
        rawDate: "2026-10-21T19:00:00Z",
        events: [
            { minute: "43'", type: "goal", team: "rm", player: "Bernardo Silva" },
            { minute: "52'", type: "goal", team: "rm", player: "Güler" },
            { minute: "83'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "85'", type: "goal", team: "opp", player: "Gomis" },
            { minute: "87'", type: "goal", team: "rm", player: "Diomandé" }
        ]
    },
    // Barcelona 1-2 Real Madrid, La Liga Matchday 10, Oct 25 2026, Spotify Camp Nou (21:00 CET = 20:00 UTC)
    "rm-barcelona-2026-10-25": {
        opponent: "Barcelona", isHome: false, rmScore: 2, oppScore: 1,
        matchday: 10, venue: "Spotify Camp Nou, Barcelona",
        rawDate: "2026-10-25T20:00:00Z",
        events: [
            { minute: "41'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "61'", type: "goal", team: "opp", player: "Raphinha" },
            { minute: "87'", type: "goal", team: "rm", player: "Mbappé" }
        ]
    },
    // Racing Santander 0-3 Real Madrid, La Liga Matchday 11, Nov 1 2026, El Sardinero (16:15 CET = 15:15 UTC)
    "rm-racing-2026-11-01": {
        opponent: "Racing Santander", isHome: false, rmScore: 3, oppScore: 0,
        matchday: 11, venue: "El Sardinero, Santander",
        rawDate: "2026-11-01T15:15:00Z",
        events: [
            { minute: "11'", type: "goal", team: "rm", player: "Mbappé", penalty: true },
            { minute: "21'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "36'", type: "goal", team: "rm", player: "Diomandé" }
        ]
    },
    // AEK Athens 2-3 Real Madrid, Champions League Matchday 4, Nov 4 2026, Allwyn Arena (18:45 CET = 17:45 UTC)
    "rm-aek-2026-11-04": {
        opponent: "AEK Athens", isHome: false, rmScore: 3, oppScore: 2,
        competition: "Champions League", matchday: 4, venue: "Allwyn Arena, Athens",
        rawDate: "2026-11-04T17:45:00Z",
        events: [
            { minute: "12'", type: "goal", team: "opp", player: "Koita" },
            { minute: "32'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "75'", type: "goal", team: "opp", player: "Pilios" },
            { minute: "78'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "90+2'", type: "goal", team: "rm", player: "Valverde" }
        ]
    },
    // Valencia 0-3 Real Madrid, La Liga Matchday 12, Nov 7 2026, Mestalla (21:00 CET = 20:00 UTC)
    "rm-valencia-2026-11-07": {
        opponent: "Valencia", isHome: false, rmScore: 3, oppScore: 0,
        matchday: 12, venue: "Mestalla, Valencia",
        rawDate: "2026-11-07T20:00:00Z",
        events: [
            { minute: "28'", type: "goal", team: "rm", player: "Valverde" },
            { minute: "36'", type: "goal", team: "rm", player: "Güler" },
            { minute: "75'", type: "goal", team: "rm", player: "Mbappé" }
        ]
    },
    // Real Madrid 2-1 Celta Vigo, La Liga Matchday 13, Nov 21 2026, Bernabéu (21:00 CET = 20:00 UTC).
    // Mbappé also missed a penalty (38'/39', skied it) — no "missed penalty" event type, so it's not listed here.
    "rm-celta-2026-11-21": {
        opponent: "Celta Vigo", isHome: true, rmScore: 2, oppScore: 1,
        matchday: 13, venue: "Santiago Bernabéu, Madrid",
        rawDate: "2026-11-21T20:00:00Z",
        events: [
            { minute: "6'", type: "goal", team: "opp", player: "Durán" },
            { minute: "66'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "85'", type: "goal", team: "rm", player: "Espí" }
        ]
    },
    // Real Madrid 5-1 PSV Eindhoven, Champions League Matchday 5, Nov 24 2026, Bernabéu (21:00 CET = 20:00 UTC)
    "rm-psv-2026-11-24": {
        opponent: "PSV Eindhoven", isHome: true, rmScore: 5, oppScore: 1,
        competition: "Champions League", matchday: 5, venue: "Santiago Bernabéu, Madrid",
        rawDate: "2026-11-24T20:00:00Z",
        events: [
            { minute: "31'", type: "goal", team: "opp", player: "Perišić", penalty: true },
            { minute: "49'", type: "goal", team: "rm", player: "Valverde" },
            { minute: "60'", type: "goal", team: "rm", player: "Bellingham" },
            { minute: "64'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "84'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "87'", type: "goal", team: "rm", player: "Vinícius Jr" }
        ]
    },
    // Real Madrid 1-2 Alavés, La Liga Matchday 14, Nov 28 2026, Bernabéu (21:00 CET = 20:00 UTC).
    // Scorers per EFE/Europa Press (Pérez's goal is 60' in EFE's goal list, 61' in the match sheet and Foot Mercato — used 61').
    // Bellingham was booked at 75' and sent off at 89' (second yellow, for simulation after VAR cancelled a penalty).
    "rm-alaves-2026-11-28": {
        opponent: "Alavés", isHome: true, rmScore: 1, oppScore: 2,
        matchday: 14, venue: "Santiago Bernabéu, Madrid",
        rawDate: "2026-11-28T20:00:00Z",
        events: [
            { minute: "22'", type: "goal", team: "opp", player: "Toni Martínez" },
            { minute: "61'", type: "goal", team: "opp", player: "Ángel Pérez" },
            { minute: "69'", type: "goal", team: "rm", player: "Mbappé" },
            { minute: "89'", type: "red", team: "rm", player: "Bellingham" }
        ]
    },
    // Real Sociedad 0-4 Real Madrid, La Liga Matchday 23 (played early, Wed Dec 2 2026), Anoeta / Reale Arena, 19:00 CET = 18:00 UTC.
    // Scorers per EFE / Real Sociedad's own report (Vinícius' goal is 77' there; AP and 101greatgoals say 76').
    "rm-sociedad-2026-12-02": {
        opponent: "Real Sociedad", isHome: false, rmScore: 4, oppScore: 0,
        matchday: 23, venue: "Reale Arena (Anoeta), San Sebastián",
        rawDate: "2026-12-02T18:00:00Z",
        events: [
            { minute: "51'", type: "goal", team: "rm", player: "Camavinga" },
            { minute: "65'", type: "goal", team: "rm", player: "Rüdiger" },
            { minute: "71'", type: "goal", team: "rm", player: "Güler" },
            { minute: "77'", type: "goal", team: "rm", player: "Vinícius Jr" }
        ]
    },
    // Athletic Club 1-1 Real Madrid, La Liga Matchday 15, Sun Dec 6 2026, San Mamés, 16:15 CET = 15:15 UTC.
    // Tchouaméni: yellow upgraded to a straight red after a VAR review (33'). Laporte 51' (header from a corner; realmadrid.com says 50'), Huijsen 56'.
    "rm-athletic-2026-12-06": {
        opponent: "Athletic Club", isHome: false, rmScore: 1, oppScore: 1,
        matchday: 15, venue: "San Mamés, Bilbao",
        rawDate: "2026-12-06T15:15:00Z",
        events: [
            { minute: "33'", type: "red", team: "rm", player: "Tchouaméni" },
            { minute: "51'", type: "goal", team: "opp", player: "Laporte" },
            { minute: "56'", type: "goal", team: "rm", player: "Huijsen" }
        ]
    }
};

/* ---- REAL MADRID SQUAD STATS (manually maintained) ------------------------
   API-Football's free plan doesn't cover the current season at all (see the
   file-header note above) — every row this used to show was really the
   2024/25 squad, which is why it looked wrong rather than just
   old: several of those players aren't even on the roster anymore. ESPN
   doesn't have a real substitute either — there's no single call that
   returns a whole squad's season goals/assists the way API-Football's did;
   getting that from ESPN would mean one request per player against a stats
   endpoint whose exact shape was never confirmed. So, same as the lineup
   above: hand-kept instead of fetched.

   HOW TO UPDATE THIS after a match: add or bump a line for anyone who
   scored or assisted (cross-reference your own synopsis write-up above —
   that's usually the easiest source). New scorer? Add a new line.
   ---------------------------------------------------------------------- */
const RM_SQUAD_STATS = [
    // Updated through Athletic Club 1-1 Real Madrid (Dec 6 2026). All competitions. Cross-checked against SoccerNews (La Liga, Nov 26) and UEFA.com (UCL, Nov 25); the Alavés, Sociedad and Athletic bumps were added by hand from the match reports.
    { player: "Kylian Mbappé", pos: "FW", goals: 20, assists: 4 }, // UCL: Inter (14'), Roma (25'), Leipzig (83'), AEK (78'), PSV x2 (64', 84'). La Liga: Sociedad x3, Málaga, Rayo x2 (14' pen, 90+1'), Elche (33'), Sevilla x2 (37', 63' pen), Barcelona x2 (41', 87'), Racing (11' pen), Valencia (75'), Alavés (69', his 14th in La Liga). Assists: 3 in La Liga per SoccerNews (incl. Espí's winner at Elche, Bellingham's equalizer vs Celta) + Güler's goal vs Leipzig in the UCL
    { player: "Jude Bellingham", pos: "MF", goals: 7, assists: 5 }, // Espanyol, Málaga, Rayo (35'), Racing (21'), AEK (32', backheel), Celta (66'), PSV (60', volley); assists: 3 in La Liga per SoccerNews (incl. the heel pass for Mbappé's 37' vs Sevilla) + the pass for Vinícius' goal vs PSV (87') + the lay-off for Mbappé's 69' goal vs Alavés
    { player: "Arda Güler", pos: "MF", goals: 5, assists: 12 }, // goals vs Málaga, Sevilla (30'), Leipzig (52'), Valencia (36'), Sociedad (71', free kick); Dec 2 at Sociedad: corner for Rüdiger (65') + pass for Vinícius (77'); Dec 6 at Athletic: cross for Huijsen's equalizer (56'); earlier: assists vs Espanyol, Rayo (Mbappé's 4th), two corners at Roma (Endrick 85', Rüdiger 90'), Bellingham at Racing (21'), Mbappé at Valencia (75'), then Valverde (49') and Mbappé (64') vs PSV. 4 in La Liga per SoccerNews + 5 in the UCL per UEFA (Roma x2, PSV x2 and one more, probably Leipzig's 43' rebound goal) = 9
    { player: "Yan Diomandé", pos: "FW", goals: 4, assists: 5 }, // assist for Camavinga's goal at Sociedad (51'); goals vs Villarreal (62'), Sevilla (82'), Leipzig (87'), Racing (36', volley); assists: Mbappé at Elche (33') and Roma (25'), Güler vs Sevilla (30'), Mbappé vs Leipzig (83')
    { player: "Carlos Espí", pos: "FW", goals: 4, assists: 0 }, // Espanyol (90'), Elche (90+1'), Roma (83'), Celta (85' winner)
    { player: "Vinícius Jr", pos: "FW", goals: 3, assists: 3 }, // goals vs Sociedad (Aug), PSV (87') and Sociedad (Dec 2, 77'); assists vs Málaga (Güler) and Rayo x2 (Carreras 17', Bellingham 35')
    { player: "Fede Valverde", pos: "MF", goals: 4, assists: 2 }, // goals vs Inter (23'), AEK (90+2' winner), Valencia (28'), PSV (49'); assists vs Sociedad and Villarreal (Diomandé)
    { player: "Álvaro Carreras", pos: "DF", goals: 1, assists: 0 }, // goal vs Rayo (17')
    { player: "Antonio Rüdiger", pos: "DF", goals: 3, assists: 0 }, // header at Atlético (89'), winner at Roma (90'), header at Sociedad (65')
    { player: "Endrick", pos: "FW", goals: 1, assists: 0 }, // header at Roma (85')
    { player: "Bernardo Silva", pos: "MF", goals: 1, assists: 1 }, // goal vs Leipzig (43'); cross for Rüdiger's goal at Atlético (89')
    { player: "Trent Alexander-Arnold", pos: "DF", goals: 0, assists: 1 }, // assist vs Málaga (30', to Mbappé)
    { player: "Brahim Díaz", pos: "MF", goals: 0, assists: 4 }, // all UCL (4 per UEFA): Mbappé vs Inter (14'), Diomandé vs Leipzig (87'), Valverde's winner at AEK (90+2') and Mbappé vs PSV (84')
    { player: "Eduardo Camavinga", pos: "MF", goals: 1, assists: 1 }, // goal at Sociedad (51'); assist for Mbappé's winner at Barcelona (87')
    { player: "Dean Huijsen", pos: "DF", goals: 1, assists: 0 }, // equalizer at Athletic (56')
    { player: "Marc Cucurella", pos: "DF", goals: 0, assists: 1 }, // cross for Bellingham's goal at AEK (32')
    { player: "Denzel Dumfries", pos: "DF", goals: 0, assists: 1 } // low cross for Mbappé's goal at AEK (78')
];

/* ---- LEAGUE TOP SCORERS (manually maintained, one list per league) -------
   Same reasoning as RM_SQUAD_STATS above: API-Football's free plan doesn't
   cover the current season, so a live "top scorers" call was quietly
   showing an old season dressed up with a "(2023/24)" label rather than
   real current numbers. Hand-kept instead — keyed by the exact leagueKey
   string each CompetitionHub uses ("Premier League", "La Liga", "UEFA
   Champions League"), which loadScorers()/loadRmOverviewLive() read
   straight from this object with no fetch involved.

   HOW TO UPDATE THIS: check a source you trust (the Premier League's own
   stats page, LaLiga.com, ESPN's league stats page, etc.), replace the
   "scorers" array for that league with the new top ~10, and update "asOf"
   to the date you checked. assists are optional — leave every player's
   assists as null if your source doesn't show them and the Assists column is
   hidden automatically (if only some players have a number, a missing one shows "—"). Ties (several players on the same goal count) can
   go in any order. Save, commit, push — no other code changes needed.
   A league with an empty "scorers" array shows "note" instead (used below
   for the Champions League before its league phase has kicked off).
   ---------------------------------------------------------------------- */
const LEAGUE_TOP_SCORERS = {
    // Source: SoccerNews stats feed (soccernews.com), page updated Nov 27 2026 (every club has played 9-11 games).
    // Everyone on 5+ goals is listed; seven more players are on 4. Assists are SoccerNews's "assists recorded by the data provider".
    "Premier League": {
        asOf: "Nov 27, 2026",
        scorers: [
            { player: "Erling Haaland", team: "Manchester City", goals: 9, assists: 0 },
            { player: "Alexander Isak", team: "Liverpool", goals: 7, assists: 0 },
            { player: "Evanilson", team: "Bournemouth", goals: 6, assists: 4 },
            { player: "Nicolas Jackson", team: "Aston Villa", goals: 6, assists: 1 },
            { player: "Thierno Barry", team: "Everton", goals: 6, assists: 1 },
            { player: "João Pedro", team: "Chelsea", goals: 5, assists: 3 },
            { player: "Marcus Tavernier", team: "Bournemouth", goals: 5, assists: 1 },
            { player: "Morgan Rogers", team: "Chelsea", goals: 5, assists: 2 },
            { player: "Rayan Cherki", team: "Manchester City", goals: 5, assists: 2 }
        ]
    },
    // Source: SoccerNews stats feed (soccernews.com), updated Nov 26 2026, after Matchday 13 (includes Real Madrid 2-1 Celta).
    // Everyone on 6+ goals is listed; Bellingham, Aubameyang, Grimaldo, Brugui and Adrián are on 5.
    // Mbappé's total matches the La Liga goals logged in RM_SQUAD_STATS (13).
    "La Liga": {
        asOf: "Nov 26, 2026, Matchday 13",
        scorers: [
            { player: "Raphinha", team: "Barcelona", goals: 15, assists: 2 },
            { player: "Kylian Mbappé", team: "Real Madrid", goals: 13, assists: 3 },
            { player: "Yassir Zabiri", team: "Racing Santander", goals: 11, assists: 0 },
            { player: "Lamine Yamal", team: "Barcelona", goals: 10, assists: 9 },
            { player: "Ante Budimir", team: "Osasuna", goals: 9, assists: 0 },
            { player: "Fermín López", team: "Barcelona", goals: 8, assists: 5 },
            { player: "Roberto Fernández", team: "Espanyol", goals: 7, assists: 0 },
            { player: "Sergio Camello", team: "Rayo Vallecano", goals: 7, assists: 2 },
            { player: "Fer Niño", team: "Elche", goals: 6, assists: 0 },
            { player: "Lucas Boyé", team: "Alavés", goals: 6, assists: 1 },
            { player: "Alex Baena", team: "Atlético Madrid", goals: 6, assists: 3 }
        ]
    },
    // Source: UEFA.com "Champions League top scorer" article, last updated Nov 25 2026, after league-phase Matchday 5.
    // Everyone on 4+ goals is listed (UEFA's own cut-off). UEFA doesn't publish assists for this list, so that column is left out.
    // Mbappé's 6 matches RM_SQUAD_STATS (Inter, Roma, Leipzig, AEK, PSV x2).
    "UEFA Champions League": {
        asOf: "Nov 25, 2026, Matchday 5",
        scorers: [
            { player: "Tasos Douvikas", team: "Como", goals: 6, assists: null },
            { player: "Kylian Mbappé", team: "Real Madrid", goals: 6, assists: null },
            { player: "Luis Suárez", team: "Sporting CP", goals: 6, assists: null },
            { player: "Erling Haaland", team: "Manchester City", goals: 5, assists: null },
            { player: "Donyell Malen", team: "Roma", goals: 5, assists: null },
            { player: "Nicolò Tresoldi", team: "Club Brugge", goals: 5, assists: null },
            { player: "Aleksei Batrakov", team: "Galatasaray", goals: 4, assists: null },
            { player: "Ousmane Dembélé", team: "Paris Saint-Germain", goals: 4, assists: null },
            { player: "Ermedin Demirović", team: "VfB Stuttgart", goals: 4, assists: null },
            { player: "Bruno Fernandes", team: "Manchester United", goals: 4, assists: null },
            { player: "Serhou Guirassy", team: "Borussia Dortmund", goals: 4, assists: null },
            { player: "Harry Kane", team: "Bayern Munich", goals: 4, assists: null },
            { player: "Raphinha", team: "Barcelona", goals: 4, assists: null },
            { player: "Fabián Ruiz", team: "Paris Saint-Germain", goals: 4, assists: null }
        ]
    }
};

class Beyond90App {
    constructor() {
        /* ---- SAMPLE / FALLBACK DATA -----------------------------------
           Shown if a live fetch fails (network hiccup, ESPN/API-Football
           having a bad day, etc.) so the site never looks broken.
        ------------------------------------------------------------------ */
        this.mockData = {
            "Premier League": {
                matchdayLabel: "Sample",
                fixtures: [
                    { home: "Arsenal", away: "Chelsea", time: "Sat, 15:00", score: "VS", venue: "Emirates Stadium" },
                    { home: "Manchester City", away: "Liverpool", time: "Sun, 16:30", score: "VS", venue: "Etihad Stadium" }
                ],
                standings: [
                    { pos: 1, team: "Arsenal", mp: 5, w: 4, d: 1, l: 0, gd: 9, pts: 13 },
                    { pos: 2, team: "Liverpool", mp: 5, w: 4, d: 0, l: 1, gd: 7, pts: 12 },
                    { pos: 3, team: "Manchester City", mp: 5, w: 3, d: 1, l: 1, gd: 5, pts: 10 }
                ],
                scorers: [
                    { player: "Erling Haaland", team: "Manchester City", goals: 7, assists: 1 },
                    { player: "Mohamed Salah", team: "Liverpool", goals: 6, assists: 3 },
                    { player: "Bukayo Saka", team: "Arsenal", goals: 4, assists: 2 }
                ]
            },
            "UEFA Champions League": {
                matchdayLabel: "Sample",
                fixtures: [
                    { home: "Real Madrid", away: "Bayern Munich", time: "Tue, 20:00", score: "VS", venue: "Santiago Bernabéu" },
                    { home: "PSG", away: "Inter Milan", time: "Wed, 20:00", score: "VS", venue: "Parc des Princes" }
                ],
                standings: [
                    { pos: 1, team: "Real Madrid", mp: 2, w: 2, d: 0, l: 0, gd: 4, pts: 6 },
                    { pos: 2, team: "Bayern Munich", mp: 2, w: 2, d: 0, l: 0, gd: 3, pts: 6 },
                    { pos: 3, team: "PSG", mp: 2, w: 1, d: 1, l: 0, gd: 2, pts: 4 }
                ],
                scorers: [
                    { player: "Kylian Mbappé", team: "Real Madrid", goals: 5, assists: 1 },
                    { player: "Harry Kane", team: "Bayern Munich", goals: 4, assists: 2 },
                    { player: "Ousmane Dembélé", team: "PSG", goals: 3, assists: 3 }
                ]
            },
            "La Liga": {
                matchdayLabel: "Sample",
                fixtures: [
                    { home: "Real Madrid", away: "Barcelona", time: "Sun, 21:00", score: "VS", venue: "Santiago Bernabéu" },
                    { home: "Atlético Madrid", away: "Sevilla", time: "Sat, 18:30", score: "VS", venue: "Cívitas Metropolitano" }
                ],
                standings: [
                    { pos: 1, team: "Real Madrid", mp: 6, w: 5, d: 1, l: 0, gd: 12, pts: 16 },
                    { pos: 2, team: "Barcelona", mp: 6, w: 5, d: 0, l: 1, gd: 10, pts: 15 },
                    { pos: 3, team: "Atlético Madrid", mp: 6, w: 4, d: 1, l: 1, gd: 6, pts: 13 }
                ],
                scorers: [
                    { player: "Kylian Mbappé", team: "Real Madrid", goals: 8, assists: 2 },
                    { player: "Robert Lewandowski", team: "Barcelona", goals: 6, assists: 1 },
                    { player: "Vinícius Jr", team: "Real Madrid", goals: 5, assists: 4 }
                ]
            },
            "Real Madrid": {
                fixtures: [
                    { home: "Real Madrid", away: "Barcelona", time: "Oct 26, 20:00", score: "VS", venue: "Santiago Bernabéu" }
                ],
                results: [
                    { home: "Real Madrid", away: "Atlético Madrid", score: "2 - 1", venue: "Santiago Bernabéu" }
                ],
                standings: [
                    { pos: 1, team: "Real Madrid", mp: 6, w: 5, d: 1, l: 0, gd: 12, pts: 16 },
                    { pos: 2, team: "Barcelona", mp: 6, w: 5, d: 0, l: 1, gd: 10, pts: 15 }
                ],
                scorers: [
                    { player: "Kylian Mbappé", team: "Real Madrid", goals: 8, assists: 2 },
                    { player: "Robert Lewandowski", team: "Barcelona", goals: 6, assists: 1 },
                    { player: "Vinícius Jr", team: "Real Madrid", goals: 5, assists: 4 }
                ]
            }
        };

        this.init();
    }

    init() {
        document.addEventListener("DOMContentLoaded", () => {
            this.setupNavigation();
            this.setupThemeToggle();
            this.setupArticleSearch();
            this.setupRmTabs();
            this.setupModal();
            this.setupImageFallback();
            this.autoLoadPageData();
            this.setupVisibilityRefresh();
        });
    }

    /* ---- IMAGE FALLBACK --------------------------------------------------
       Cover photos (article covers, article-grid card images) are set as
       an inline CSS background-image. If a photo file is missing or
       misnamed — a common gotcha: GitHub Pages is case-sensitive, so
       "Julian-Alvarez.jpg" and "julian-alvarez.jpg" are different files
       there even though they're the same file on Windows/Mac — a broken
       background-image just leaves a blank box. Unlike an <img> tag, a CSS
       background has no built-in onerror. This probes each one with a
       throwaway Image() and, if it 404s, clears the inline style so the
       gradient placeholder already defined in style.css shows through
       instead of a blank void.
    ------------------------------------------------------------------ */
    setupImageFallback() {
        const els = document.querySelectorAll('.article-cover[style*="background-image"], .card-image[style*="background-image"]');
        els.forEach(el => {
            const match = el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
            if (!match || !match[1]) return;
            const probe = new Image();
            probe.onerror = () => { el.style.backgroundImage = ""; };
            probe.src = match[1];
        });
    }

    // Browsers throttle setInterval timers hard in a backgrounded tab —
    // sometimes pausing them almost entirely — so the 60s live-polling used
    // throughout this file can go stale for as long as the tab isn't in
    // focus, only catching up once something forces a fresh run. This is
    // that something: the moment the tab becomes visible again, everything
    // currently on screen refreshes immediately instead of waiting on
    // whatever's left of its throttled timer.
    setupVisibilityRefresh() {
        let lastRefresh = Date.now();
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState !== "visible") return;
            const now = Date.now();
            if (now - lastRefresh < 10000) return; // debounce rapid tab-switching
            lastRefresh = now;

            if (this.plHub) this.plHub.loadRound(true);
            if (this.laLigaHub) this.laLigaHub.loadRound(true);
            if (this.uclHub) this.uclHub.loadRound(true);

            const page = document.body.getAttribute("data-page");
            if (page === "real-madrid") this.loadRmOverviewLive(true);
            else if (page === "home") this.loadHomeSidebarLive();
        });
    }

    /* ---- NAVIGATION ---------------------------------------------------- */
    setupNavigation() {
        const toggle = document.getElementById("menu-toggle");
        const nav = document.getElementById("nav-menu");
        if (toggle && nav) {
            toggle.addEventListener("click", () => nav.classList.toggle("active"));
            nav.querySelectorAll("a").forEach(link =>
                link.addEventListener("click", () => nav.classList.remove("active"))
            );
        }
    }

    /* ---- DARK MODE ------------------------------------------------------ */
    setupThemeToggle() {
        const btn = document.getElementById("theme-toggle");
        if (!btn) return;

        let saved = null;
        try { saved = localStorage.getItem("beyond90-theme"); } catch (err) { /* ignore */ }

        const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (saved === "dark" || (!saved && prefersDark)) {
            document.body.classList.add("dark-theme");
            btn.textContent = "☀️";
        }

        btn.addEventListener("click", () => {
            const isDark = document.body.classList.toggle("dark-theme");
            btn.textContent = isDark ? "☀️" : "🌙";
            try { localStorage.setItem("beyond90-theme", isDark ? "dark" : "light"); } catch (err) { /* ignore */ }
        });
    }

    /* ---- ARTICLE SEARCH & FILTER ---------------------------------------- */
    setupArticleSearch() {
        const searchInput = document.getElementById("article-search");
        // Length (Short/Long reads) ANDs with the search box — the topic
        // filter (All/Analysis/World Cup) was removed since it wasn't
        // pulling its weight with only two real categories.
        const lengthButtons = document.querySelectorAll("#length-filters .rm-nav-btn");
        const articleCards = document.querySelectorAll(".article-card");
        const emptyState = document.getElementById("articles-empty-state");

        if (!searchInput && lengthButtons.length === 0) return;

        let currentLength = "ALL";
        let searchQuery = "";

        const filterArticles = () => {
            let visibleCount = 0;
            articleCards.forEach(card => {
                const length = card.getAttribute("data-length") || "";
                const title = card.getAttribute("data-title") || "";
                const matchesLength = currentLength === "ALL" || length === currentLength;
                const matchesSearch = title.toLowerCase().includes(searchQuery.toLowerCase());
                const visible = matchesLength && matchesSearch;
                card.style.display = visible ? "flex" : "none";
                if (visible) visibleCount++;
            });
            if (emptyState) emptyState.style.display = visibleCount === 0 ? "block" : "none";
        };

        if (searchInput) {
            searchInput.addEventListener("input", (e) => {
                searchQuery = e.target.value;
                filterArticles();
            });
        }

        lengthButtons.forEach(btn => {
            btn.addEventListener("click", (e) => {
                lengthButtons.forEach(b => b.classList.remove("active"));
                e.target.classList.add("active");
                currentLength = e.target.getAttribute("data-length") || "ALL";
                filterArticles();
            });
        });
    }

    /* ---- REAL MADRID TABS ---------------------------------------- */
    setupRmTabs() {
        const buttons = document.querySelectorAll(".rm-sub-nav [data-tab]");
        if (!buttons.length) return;
        buttons.forEach(btn => {
            btn.addEventListener("click", () => {
                buttons.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                document.querySelectorAll(".rm-tab-page").forEach(tab => tab.classList.remove("active"));
                const target = document.getElementById(`rm-tab-${btn.getAttribute("data-tab")}`);
                if (target) target.classList.add("active");
            });
        });
    }

    /* ---- PAGE AUTO-LOAD ---------------------------------------- */
    autoLoadPageData() {
        const page = document.body.getAttribute("data-page");

        if (page === "premier-league") {
            this.plHub = new CompetitionHub(this, {
                espnLeague: ESPN_CONFIG.leagues.premierLeague,
                leagueKey: "Premier League",
                fixturesId: "pl-fixtures-container",
                standingsId: "pl-standings-container",
                scorersId: "pl-scorers-container",
                statusId: "pl-sync-status",
                labelId: "pl-md-label",
                prevId: "pl-md-prev",
                nextId: "pl-md-next",
                refreshId: "pl-refresh-btn"
            });
            this.plHub.init();
        } else if (page === "ucl") {
            this.uclHub = new CompetitionHub(this, {
                espnLeague: ESPN_CONFIG.leagues.championsLeague,
                leagueKey: "UEFA Champions League",
                fixturesId: "ucl-fixtures-container",
                standingsId: "ucl-standings-container",
                scorersId: "ucl-scorers-container",
                statusId: "ucl-sync-status",
                labelId: "ucl-md-label",
                prevId: "ucl-md-prev",
                nextId: "ucl-md-next",
                refreshId: "ucl-refresh-btn"
            });
            this.uclHub.init();
        } else if (page === "la-liga") {
            this.laLigaHub = new CompetitionHub(this, {
                espnLeague: ESPN_CONFIG.leagues.laLiga,
                leagueKey: "La Liga",
                fixturesId: "ll-fixtures-container",
                standingsId: "ll-standings-container",
                scorersId: "ll-scorers-container",
                statusId: "ll-sync-status",
                labelId: "ll-md-label",
                prevId: "ll-md-prev",
                nextId: "ll-md-next",
                refreshId: "ll-refresh-btn"
            });
            this.laLigaHub.init();
        } else if (page === "real-madrid") {
            this.renderRmSquadStats();
            this.loadRmOverviewLive();
        } else if (page === "match-reports") {
            this.loadMatchReportsArchive();
        } else if (page === "home") {
            this.loadHomeSidebarLive();
        }
    }

    /* ---- ESPN FETCH + CACHE ---------------------------------------------
       No key, no proxy — straight to ESPN, cached in localStorage for a
       few minutes so flipping between pages doesn't re-fetch constantly.
    ------------------------------------------------------------------ */
    async fetchEspn(url, cacheMinutes = ESPN_CONFIG.cacheMinutes, forceRefresh = false) {
        const cacheKey = `espn_cache_${url}`;
        if (!forceRefresh) {
            try {
                const cached = localStorage.getItem(cacheKey);
                if (cached) {
                    const { timestamp, data } = JSON.parse(cached);
                    if (Date.now() - timestamp < cacheMinutes * 60000) return data;
                }
            } catch (err) { /* localStorage unavailable — just fetch fresh */ }
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`ESPN request failed (${response.status}) for ${url}`);
        const data = await response.json();
        try { localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data })); } catch (err) { /* storage full — not fatal */ }
        return data;
    }

    espnScoreboardUrl(leagueSlug, datesParam, limit) {
        const base = `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/scoreboard`;
        if (!datesParam) return base;
        return `${base}?dates=${datesParam}${limit ? `&limit=${limit}` : ''}`;
    }
    // NOTE: soccer standings return an empty {} on /apis/site/v2/ — has to
    // be /apis/v2/ instead. See the comment block at the top of this file.
    espnStandingsUrl(leagueSlug) {
        return `https://site.api.espn.com/apis/v2/sports/soccer/${leagueSlug}/standings`;
    }
    // Real Madrid's fixtures/results — built from the SAME scoreboard
    // endpoint the league hubs use (verified working), filtered down to
    // matches involving Real Madrid, rather than the separate
    // teams/{id}/schedule resource. That endpoint is real and documented,
    // but soccer isn't guaranteed to return the same shape American sports
    // do — that's very likely why this page was coming up empty. Scoreboard
    // is a shape we've already confirmed with real data, so this leans on
    // the safer bet. Covers La Liga + Champions League; doesn't currently
    // include Copa del Rey (ESPN slug esp.copa_del_rey, if you want to add
    // it — same pattern, just another league to fetch and merge).
    // daysBack/daysForward default to a rolling 30/60-day window (fine for
    // "recent results" + "upcoming fixtures" on the Overview tab and the
    // homepage sidebar, which only ever need matches near today). The
    // Match Reports archive page passes a much wider daysBack instead —
    // it needs to keep finding a match with a synopsis (see
    // RM_MATCH_SYNOPSES) for as long as that match stays in the archive,
    // not just while it's recent.
    // ESPN BLOCKED DATE RANGES (dates=20260918-20260920) around Sep 15, 2026 —
    // they now return 400 on every league. A single day (dates=20260918),
    // a month (dates=202609) and a year (dates=2026) still work. So instead
    // of asking for a range, we ask for whole MONTHS (limit=400 so nothing
    // gets cut off), merge them, and trim to the window we want right here
    // in the browser. If the month request also fails, it falls back to one
    // request per day. Returns the same {events: [...]} shape as before, so
    // everything downstream is unchanged.
    async fetchEspnWindow(leagueSlug, start, end, forceRefresh = false) {
        const dayStart = d => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        const startMs = dayStart(start);
        const endMs = dayStart(end) + 86399999;
        const ym = d => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

        const months = [];
        for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d.getTime() <= endMs; d.setUTCMonth(d.getUTCMonth() + 1)) {
            months.push(ym(d));
        }

        const gather = async (params) => {
            const results = await Promise.allSettled(params.map(prm =>
                this.fetchEspn(this.espnScoreboardUrl(leagueSlug, prm, 400), ESPN_CONFIG.cacheMinutes, forceRefresh)
            ));
            const events = [];
            let anyOk = false;
            results.forEach((r, i) => {
                if (r.status !== "fulfilled") {
                    console.warn(`ESPN scoreboard failed for ${leagueSlug} (dates=${params[i]}):`, r.reason);
                    return;
                }
                anyOk = true;
                events.push(...(r.value.events || []));
            });
            return { events, anyOk };
        };

        let { events, anyOk } = await gather(months);
        if (!anyOk) {
            const days = [];
            for (let t = startMs; t <= endMs && days.length < 21; t += 86400000) days.push(this.formatYmd(new Date(t)));
            ({ events, anyOk } = await gather(days));
        }
        if (!anyOk) throw new Error(`ESPN scoreboard unavailable for ${leagueSlug}`);

        const seen = new Set();
        const inWindow = events.filter(e => {
            if (e.id) {
                if (seen.has(e.id)) return false;
                seen.add(e.id);
            }
            const comp = (e.competitions && e.competitions[0]) || {};
            const t = new Date(comp.date || e.date).getTime();
            return isNaN(t) || (t >= startMs && t <= endMs);
        });
        return { events: inWindow };
    }

    // Per-team schedule URL — backup route for Real Madrid only.
    espnTeamScheduleUrl(leagueSlug, teamId) {
        return `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/teams/${teamId}/schedule`;
    }

    async fetchRmMatches(forceRefresh = false, daysBack = 30, daysForward = 60) {
        const now = new Date();
        const from = new Date(now); from.setUTCDate(from.getUTCDate() - daysBack);
        const to = new Date(now); to.setUTCDate(to.getUTCDate() + daysForward);
        const rmId = String(ESPN_CONFIG.realMadridTeamId);
        const leagueSlugs = [ESPN_CONFIG.leagues.laLiga, ESPN_CONFIG.leagues.championsLeague];

        // Main route: month-by-month scoreboards, keep only Real Madrid's.
        const responses = await Promise.allSettled(
            leagueSlugs.map(slug => this.fetchEspnWindow(slug, from, to, forceRefresh))
        );
        const matches = [];
        responses.forEach((result, i) => {
            if (result.status !== "fulfilled") {
                console.warn(`ESPN fetch failed for ${leagueSlugs[i]} while building Real Madrid's schedule:`, result.reason);
                return;
            }
            (result.value.events || []).forEach(e => {
                const mapped = this.mapEspnEvent(e);
                mapped.leagueSlug = leagueSlugs[i];
                if (mapped.homeId === rmId || mapped.awayId === rmId) matches.push(mapped);
            });
        });
        if (matches.length) return matches;

        // Backup route: ESPN's per-team schedule (plain + ?fixture=true for
        // upcoming), deduped by match id and trimmed to the same window.
        console.warn("Month scoreboards gave no Real Madrid matches — trying the team-schedule route.");
        const requests = [];
        leagueSlugs.forEach(slug => {
            const base = this.espnTeamScheduleUrl(slug, rmId);
            requests.push({ slug, url: base }, { slug, url: `${base}?fixture=true` });
        });
        const sched = await Promise.allSettled(
            requests.map(r => this.fetchEspn(r.url, ESPN_CONFIG.cacheMinutes, forceRefresh))
        );
        const seen = new Set();
        const backup = [];
        sched.forEach((result, i) => {
            if (result.status !== "fulfilled") {
                console.warn(`ESPN team schedule failed (${requests[i].url}):`, result.reason);
                return;
            }
            (result.value.events || []).forEach(e => {
                const mapped = this.mapEspnEvent(e);
                if (mapped.id && seen.has(mapped.id)) return;
                const d = mapped.rawDate ? new Date(mapped.rawDate) : null;
                if (d && !isNaN(d.getTime()) && (d < from || d > to)) return;
                if (mapped.id) seen.add(mapped.id);
                mapped.leagueSlug = requests[i].slug;
                backup.push(mapped);
            });
        });
        return backup;
    }

    /* ---- ESPN RESPONSE → CARD/TABLE SHAPE --------------------------------
       Mapped into the same shape the old football-data.org version used
       (id/home/away/time/score/venue/status/isLive/statusLabel/etc.) so
       renderMatchCard, the modal, and RM_MATCH_SYNOPSES all keep working
       unchanged. matchday/stage/group are always null now — ESPN doesn't
       expose a matchday number for soccer — so those modal rows just don't
       render (see openMatchModal's conditionals further down).
    ------------------------------------------------------------------ */
    mapEspnEvent(event) {
        const comp = (event.competitions && event.competitions[0]) || {};
        const status = comp.status || event.status || {};
        const statusType = status.type || {};
        const state = statusType.state; // "pre" | "in" | "post"
        const completed = Boolean(statusType.completed);
        const isLive = state === "in";

        const competitors = comp.competitors || [];
        const home = competitors.find(c => c.homeAway === "home") || {};
        const away = competitors.find(c => c.homeAway === "away") || {};
        const homeId = home.team && home.team.id;
        const awayId = away.team && away.team.id;

        const rawDate = comp.date || event.date || null;
        const date = new Date(rawDate);
        const time = isNaN(date.getTime())
            ? "TBD"
            : date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

        // Scoreboard gives score as a string ("2"); the per-team schedule
        // endpoint gives it as an object ({value, displayValue}). Handle both.
        const scoreOf = c => {
            const sc = c.score;
            if (sc == null) return null;
            if (typeof sc === "object") {
                if (sc.displayValue != null) return sc.displayValue;
                return sc.value != null ? String(Math.round(sc.value)) : null;
            }
            return sc;
        };
        let score = "VS";
        if ((completed || isLive) && scoreOf(home) != null && scoreOf(away) != null) {
            score = `${scoreOf(home)} - ${scoreOf(away)}`;
        }

        const desc = statusType.description || "";
        let statusLabel = null;
        if (isLive) {
            statusLabel = status.displayClock && status.displayClock !== "0'" ? `LIVE ${status.displayClock}` : "LIVE";
        } else if (/postponed/i.test(desc)) {
            statusLabel = "Postponed";
        } else if (/cancel/i.test(desc)) {
            statusLabel = "Cancelled";
        } else if (/suspend/i.test(desc)) {
            statusLabel = "Suspended";
        }

        // Goals + cards, straight from ESPN — no API-Football call needed,
        // and no daily quota either. ESPN embeds this list (competitions[0]
        // .details) right on the same scoreboard payload we already fetch,
        // and it updates live as a match progresses, same as the score does.
        // Confirmed field names against a real finished match's response.
        const events = (comp.details || [])
            .filter(d => d && (d.scoringPlay || d.yellowCard || d.redCard))
            .map(d => {
                const athlete = d.athletesInvolved && d.athletesInvolved[0];
                const teamId = d.team && d.team.id;
                return {
                    seconds: (d.clock && d.clock.value) || 0,
                    minute: (d.clock && d.clock.displayValue) || "",
                    type: d.redCard ? "red" : (d.yellowCard ? "yellow" : "goal"),
                    teamSide: teamId === homeId ? "home" : (teamId === awayId ? "away" : null),
                    player: (athlete && (athlete.shortName || athlete.displayName)) || "Unknown",
                    ownGoal: Boolean(d.ownGoal),
                    penalty: Boolean(d.penaltyKick)
                };
            })
            .sort((a, b) => a.seconds - b.seconds);

        return {
            id: event.id || null,
            home: (home.team && (home.team.shortDisplayName || home.team.displayName)) || "TBD",
            away: (away.team && (away.team.shortDisplayName || away.team.displayName)) || "TBD",
            homeId: homeId || null,
            awayId: awayId || null,
            time,
            score,
            venue: (comp.venue && comp.venue.fullName) || "Venue TBC",
            status: completed ? "FINISHED" : (isLive ? "IN_PLAY" : "SCHEDULED"),
            isLive,
            statusLabel,
            events,
            halftime: null,
            matchday: null,
            stage: null,
            group: null,
            rawDate
        };
    }

    extractEspnStandingsEntries(data) {
        if (data && data.children && data.children[0] && data.children[0].standings && data.children[0].standings.entries) {
            return data.children[0].standings.entries;
        }
        if (data && data.standings && data.standings.entries) return data.standings.entries;
        return [];
    }

    mapEspnStandingsRow(entry) {
        const stat = (name) => {
            const found = (entry.stats || []).find(s => s.name === name);
            return found ? found.value : null;
        };
        return {
            pos: stat("rank"),
            team: (entry.team && (entry.team.shortDisplayName || entry.team.displayName)) || "Unknown",
            mp: stat("gamesPlayed"),
            w: stat("wins"),
            d: stat("ties"),
            l: stat("losses"),
            gd: stat("pointDifferential"),
            pts: stat("points")
        };
    }

    /* ---- ROUND (MATCHDAY) BUILDING ----------------------------------------
       ESPN's scoreboard response describes a season's calendar in one of
       TWO different shapes depending on the competition — confirmed
       against real fetches, Aug 23 2026:

         "day"  — a flat array of match-date strings for the whole season.
                  This is what Premier League and La Liga use. Since every
                  team plays every round with no byes, we can cluster
                  consecutive dates into weekly rounds (clusterDates below)
                  and just number them in order — round 1 IS Matchday 1,
                  round 2 IS Matchday 2, etc. Accurate as long as a fixture
                  reschedule doesn't shift a match into a totally different
                  week's cluster.

         "list" — ONE wrapper entry whose own `entries` array is the
                  competition's actual named STAGES, each with a real
                  start/end date and ESPN's own official label. This is
                  UCL's new format: League Phase, Knockout Round Playoffs,
                  Round of 16, Quarterfinals, Semifinals, Final. We use
                  those labels directly (far better than a guessed date
                  range), and for any stage that spans more than one
                  matchday/leg — the League Phase, or a two-legged
                  knockout tie — we fetch just that stage's own date
                  window and cluster IT too, producing labels like
                  "League Phase — Matchday 3" or "Round of 16 — Leg 2".

       Before this fix, every competition was run through the "day" logic
       above, including "list"-shaped ones. `new Date()` on a stage OBJECT
       (not a date string) produces Invalid Date, which collapsed UCL's
       entire season into one unusable "round" spanning the whole year —
       the real cause behind UCL's matchday browsing not working right.
    ------------------------------------------------------------------ */
    async buildRounds(seasonScoreboard, espnLeague) {
        const leagueObj = (seasonScoreboard.leagues && seasonScoreboard.leagues[0]) || {};
        const calendarType = leagueObj.calendarType;
        const calendar = leagueObj.calendar || [];

        if (calendarType === "list") {
            return this.buildStageRounds(calendar, espnLeague);
        }

        // Flat day-list (Premier League, La Liga, …) — cluster into weekly
        // rounds and number them in order.
        const dates = (calendar || []).map(d => new Date(d)).filter(d => !isNaN(d.getTime()));
        return this.clusterDates(dates).map((r, i) => ({
            start: r.start,
            end: r.end,
            label: `Matchday ${i + 1}`
        }));
    }

    // Stage-shaped competitions (UCL). Each named stage becomes at least
    // one browsable round; stages spanning multiple matchdays or legs get
    // sub-divided using the same date-clustering technique.
    async buildStageRounds(calendar, espnLeague) {
        const stageEntries = (calendar[0] && calendar[0].entries) || [];
        if (!stageEntries.length) return [];

        const results = await Promise.allSettled(stageEntries.map(stage => {
            const start = new Date(stage.startDate);
            const end = new Date(stage.endDate);
            return this.fetchEspnWindow(espnLeague, start, end);
        }));

        const rounds = [];
        stageEntries.forEach((stage, i) => {
            const result = results[i];
            const stageEvents = (result.status === "fulfilled" && result.value.events) || [];
            if (result.status !== "fulfilled") {
                console.warn(`ESPN fetch failed for stage "${stage.label}":`, result.reason);
            }
            const eventDates = stageEvents.map(e => {
                const comp = (e.competitions && e.competitions[0]) || {};
                return new Date(comp.date || e.date);
            }).filter(d => !isNaN(d.getTime()));

            const subRounds = this.clusterDates(eventDates);
            const stageLabel = stage.label || "Round";
            const fallbackStart = new Date(stage.startDate);
            const fallbackEnd = new Date(stage.endDate);

            if (!subRounds.length) {
                // No events fetched (fetch failed, or nothing scheduled yet
                // for a future stage) — still show it as a browsable round
                // using the stage's own date window, so the arrows don't
                // just skip a whole stage of the competition.
                rounds.push({ start: fallbackStart, end: fallbackEnd, label: stageLabel });
            } else if (subRounds.length === 1) {
                rounds.push({ start: subRounds[0].start, end: subRounds[0].end, label: stageLabel });
            } else if (/league phase|group stage/i.test(stageLabel)) {
                subRounds.forEach((sr, j) => rounds.push({ start: sr.start, end: sr.end, label: `${stageLabel} — Matchday ${j + 1}` }));
            } else if (subRounds.length === 2) {
                rounds.push({ start: subRounds[0].start, end: subRounds[0].end, label: `${stageLabel} — Leg 1` });
                rounds.push({ start: subRounds[1].start, end: subRounds[1].end, label: `${stageLabel} — Leg 2` });
            } else {
                subRounds.forEach((sr, j) => rounds.push({ start: sr.start, end: sr.end, label: `${stageLabel} (${j + 1})` }));
            }
        });
        return rounds;
    }

    // Groups a list of Dates into rounds — a new round starts whenever
    // there's a gap of more than 3 days since the previous match-date.
    // That naturally separates one weekend/midweek round from the next
    // (and skips over international breaks) without needing an explicit
    // matchday number from ESPN.
    clusterDates(dates) {
        if (!dates.length) return [];
        const sorted = [...dates].sort((a, b) => a - b);
        const groups = [];
        let current = [sorted[0]];
        for (let i = 1; i < sorted.length; i++) {
            const gapDays = (sorted[i] - sorted[i - 1]) / 86400000;
            if (gapDays > 3) {
                groups.push(current);
                current = [sorted[i]];
            } else {
                current.push(sorted[i]);
            }
        }
        groups.push(current);
        return groups.map(g => ({ start: g[0], end: g[g.length - 1] }));
    }

    formatYmd(d) {
        return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    }

    formatRoundLabel(round) {
        return round.label;
    }

    // ESPN wants YYYYMMDD-YYYYMMDD. Widen by a day on each side so a match
    // near midnight in the visitor's timezone doesn't get trimmed off.
    formatDatesParam(round) {
        const fmt = d => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
        const start = new Date(round.start); start.setUTCDate(start.getUTCDate() - 1);
        const end = new Date(round.end); end.setUTCDate(end.getUTCDate() + 1);
        return `${fmt(start)}-${fmt(end)}`;
    }

    formatStage(stage) {
        if (!stage) return "Fixtures";
        return stage.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    }

    skeletonBlock(count) {
        return `<div class="skeleton-wrapper">${Array.from({ length: count }).map(() => '<div class="skeleton-card"></div>').join('')}</div>`;
    }

    /* ---- REAL MADRID OVERVIEW (team-scoped) ------------------------------ */
    async loadRmOverviewLive(forceRefresh = false) {
        const fixturesEl = document.getElementById("rm-fixtures-container");
        const resultsEl = document.getElementById("rm-results-container");
        const standingsEl = document.getElementById("rm-standings-container");
        const scorersEl = document.getElementById("rm-scorers-container");

        if (fixturesEl) fixturesEl.innerHTML = this.skeletonBlock(1);
        if (resultsEl) resultsEl.innerHTML = this.skeletonBlock(1);
        if (standingsEl) standingsEl.innerHTML = this.skeletonBlock(3);
        if (scorersEl) scorersEl.innerHTML = this.skeletonBlock(3);

        try {
            const events = await this.fetchRmMatches(forceRefresh);
            const now = new Date();

            // Live matches were vanishing from both lists here: once kickoff
            // passes, a live match's kickoff time is in the past (fails the
            // "upcoming" check) but its status isn't "FINISHED" yet either
            // (fails the "recent result" check) — so it fell through both
            // filters and just disappeared mid-match. Pulling live matches
            // out as their own bucket first, and always including them in
            // "Upcoming Matches" regardless of kickoff time, fixes that.
            const live = events.filter(e => e.isLive);
            const upcoming = events
                .filter(e => !e.isLive && e.status !== "FINISHED" && e.rawDate && new Date(e.rawDate) >= now)
                .sort((a, b) => new Date(a.rawDate) - new Date(b.rawDate));
            const fixtures = [...live, ...upcoming].slice(0, 5);

            const results = events
                .filter(e => !e.isLive && e.status === "FINISHED")
                .sort((a, b) => new Date(b.rawDate) - new Date(a.rawDate))
                .slice(0, 3)
                .map(m => {
                    const k = this.rmRegistryKeyFor(m);
                    m.synopsis = (k && RM_MATCH_SYNOPSES[k]) || null;
                    m.lineup = (k && RM_MATCH_LINEUPS[k]) || null;
                    m.photo = (k && RM_MATCH_PHOTOS[k]) || null;
                    if (k && RM_MATCH_INFO[k]) {
                        m.competition = RM_MATCH_INFO[k].competition || "La Liga";
                        if (m.matchday == null) m.matchday = RM_MATCH_INFO[k].matchday ?? null;
                    }
                    return m;
                });

            // Full finished list (not sliced to 3), oldest → newest, for the
            // goals-for/against trend chart — see renderRmGoalsTrend/
            // buildGoalsTrendSvg above.
            const allFinishedAscending = events
                .filter(e => !e.isLive && e.status === "FINISHED" && e.rawDate)
                .sort((a, b) => new Date(a.rawDate) - new Date(b.rawDate));
            this.renderRmGoalsTrend(allFinishedAscending);

            const fixturesHeading = document.getElementById("rm-fixtures-heading");
            if (fixturesHeading) fixturesHeading.textContent = live.length ? "Live Now" : "Upcoming Matches";

            if (fixturesEl) {
                fixturesEl.innerHTML = fixtures.length
                    ? fixtures.map(f => this.renderMatchCard(f, "Real Madrid")).join('')
                    : `<div class="empty-state">No upcoming fixtures returned right now.</div>`;
            }
            if (resultsEl) {
                resultsEl.innerHTML = results.length
                    ? results.map(r => this.renderMatchCard(r, "Real Madrid")).join('')
                    : `<div class="empty-state">No recent results returned right now.</div>`;
            }

            if (this.rmPollTimer) { clearInterval(this.rmPollTimer); this.rmPollTimer = null; }
            if (fixtures.some(f => f.isLive) || results.some(r => r.isLive)) {
                this.rmPollTimer = setInterval(() => this.loadRmOverviewLive(true), 60000);
            }
        } catch (err) {
            console.warn("ESPN Real Madrid schedule fetch failed, showing sample data instead:", err);
            this.loadRmOverview();
        }

        // Standings/scorers reuse the same La Liga cache key as the La Liga
        // hub page, so visiting both usually costs zero extra requests.
        try {
            const standingsData = await this.fetchEspn(this.espnStandingsUrl(ESPN_CONFIG.leagues.laLiga), ESPN_CONFIG.cacheMinutes, forceRefresh);
            const table = this.extractEspnStandingsEntries(standingsData).map(e => this.mapEspnStandingsRow(e));
            if (standingsEl) standingsEl.innerHTML = this.renderStandingsTable(table, "Real Madrid");
        } catch (err) {
            console.warn("ESPN La Liga standings failed on the Real Madrid page:", err);
            if (standingsEl) standingsEl.innerHTML = `<div class="empty-state">Standings unavailable right now.</div>`;
        }

        // Reuses the same hand-kept La Liga list as the La Liga hub page —
        // see LEAGUE_TOP_SCORERS near the top of this file.
        this.renderTopScorersInto(scorersEl, "rm-scorers-heading", "La Liga Top Scorers", "La Liga");
    }

    // Shared by every "Top Scorers" box on the site (league hubs + this RM
    // page) — looks up the hand-kept LEAGUE_TOP_SCORERS entry for
    // leagueKey, renders its table (or its "note" if there's nothing to
    // show yet, e.g. UCL before the league phase starts), and stamps the
    // heading with the "as of" date so it's never mistaken for live data.
    renderTopScorersInto(containerEl, headingId, baseLabel, leagueKey) {
        if (!containerEl) return;
        const data = LEAGUE_TOP_SCORERS[leagueKey];
        const headingEl = document.getElementById(headingId);
        if (!data) {
            containerEl.innerHTML = `<div class="empty-state">Top scorers aren't set up for this competition yet.</div>`;
            return;
        }
        containerEl.innerHTML = data.scorers.length
            ? this.renderScorersTable(data.scorers)
            : `<div class="empty-state">${data.note || "No scorer data yet."}</div>`;
        if (headingEl) headingEl.textContent = data.asOf ? `${baseLabel} (as of ${data.asOf})` : baseLabel;
    }

    // Builds full match-card-ready objects for every match that has a
    // synopsis, straight from the hand-kept RM_MATCH_INFO/RM_MATCH_SYNOPSES/
    // RM_MATCH_LINEUPS/RM_MATCH_PHOTOS registries above — no ESPN fetch
    // involved, so nothing here can go stale, rate-limit, or come back
    // empty because of a visitor's network/browser. Same output shape as
    // mapEspnEvent() so renderMatchCard()/openMatchModal() need no changes
    // to consume it. Newest first.
    // Which hand-kept entry (RM_MATCH_SYNOPSES / LINEUPS / PHOTOS / INFO) belongs
    // to a live ESPN match on the Real Madrid page? Matches by opponent name +
    // kickoff date (within ~30 hours), so a write-up shows up on the right card
    // even when the key isn't ESPN's numeric match ID. Falls back to the ID.
    rmRegistryKeyFor(match) {
        if (!match) return null;
        const norm = s => String(s || "")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .toLowerCase().replace(/[^a-z0-9 ]/g, " ")
            .replace(/\b(cf|fc|club|de)\b/g, " ").replace(/\s+/g, " ").trim();
        const oppName = norm(norm(match.home).includes("real madrid") ? match.away : match.home);
        const when = new Date(match.rawDate).getTime();
        if (oppName && !isNaN(when)) {
            const words = x => x.split(" ").filter(w => w.length >= 4 && w !== "real");
            for (const [key, info] of Object.entries(RM_MATCH_INFO)) {
                const t = new Date(info.rawDate).getTime();
                if (isNaN(t) || Math.abs(t - when) > 30 * 3600 * 1000) continue;
                const infoName = norm(info.opponent);
                if (oppName.includes(infoName) || infoName.includes(oppName)
                    || words(oppName).some(w => words(infoName).includes(w))) return key;
            }
        }
        return (match.id != null && RM_MATCH_SYNOPSES[match.id]) ? String(match.id) : null;
    }

    buildRmMatchReports() {
        return Object.keys(RM_MATCH_SYNOPSES)
            .map(id => {
                const info = RM_MATCH_INFO[id];
                if (!info) {
                    console.warn(`RM_MATCH_SYNOPSES has an entry for match ${id} with no matching RM_MATCH_INFO — skipping it on the Match Reports page until that's added.`);
                    return null;
                }
                const rmSide = info.isHome ? "home" : "away";
                const oppSide = info.isHome ? "away" : "home";
                const events = (info.events || []).map(e => ({
                    minute: e.minute,
                    type: e.type,
                    teamSide: e.team === "rm" ? rmSide : oppSide,
                    player: e.player,
                    ownGoal: Boolean(e.ownGoal),
                    penalty: Boolean(e.penalty)
                }));
                const date = new Date(info.rawDate);
                const time = isNaN(date.getTime())
                    ? "TBD"
                    : date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

                return {
                    id,
                    home: info.isHome ? "Real Madrid" : info.opponent,
                    away: info.isHome ? info.opponent : "Real Madrid",
                    time,
                    score: info.isHome ? `${info.rmScore} - ${info.oppScore}` : `${info.oppScore} - ${info.rmScore}`,
                    venue: info.venue,
                    status: "FINISHED",
                    isLive: false,
                    statusLabel: null,
                    events,
                    halftime: null,
                    matchday: info.matchday ?? null,
                    competition: info.competition || "La Liga",
                    stage: null,
                    group: null,
                    rawDate: info.rawDate,
                    synopsis: RM_MATCH_SYNOPSES[id],
                    lineup: RM_MATCH_LINEUPS[id] || null,
                    photo: RM_MATCH_PHOTOS[id] || null
                };
            })
            .filter(Boolean)
            .sort((a, b) => new Date(b.rawDate) - new Date(a.rawDate));
    }

    // Match Reports archive page — every RM match that has a synopsis,
    // newest first, reusing the exact same renderMatchCard() + modal
    // system as the Real Madrid hub (a card here opens the same
    // synopsis/lineup/photo popup). Fully synchronous and hand-kept (see
    // buildRmMatchReports() above) — no fetch, so no loading state and
    // nothing for a slow or blocked network to break.
    loadMatchReportsArchive() {
        const el = document.getElementById("match-reports-list");
        if (!el) return;
        const reports = this.buildRmMatchReports();
        el.innerHTML = reports.length
            ? reports.map(m => this.renderMatchCard(m, "Real Madrid")).join('')
            : `<div class="empty-state">No match reports yet — they'll show up here as soon as one's written.</div>`;
    }

    // Populates the homepage's two cards. "Latest Match Report" is fully
    // hand-kept (see buildRmMatchReports() above) — same fix as the Match
    // Reports archive page, no fetch needed, so adding a new synopsis is
    // still the only thing needed to make it show up here. "Real Madrid
    // — Next Up" is the one card that genuinely needs a live fetch (an
    // unplayed fixture can't be hand-kept ahead of time), so it still
    // pulls from ESPN and falls back to sample data if that fails.
    async loadHomeSidebarLive() {
        const sidebar = document.getElementById("latest-match-sidebar");
        const reportSidebar = document.getElementById("latest-report-sidebar");
        if (reportSidebar) {
            const latestReport = this.buildRmMatchReports().slice(0, 1);
            reportSidebar.innerHTML = latestReport.length
                ? latestReport.map(m => this.renderMatchCard(m, "Real Madrid")).join('')
                : `<div class="empty-state">No match reports yet.</div>`;
        }
        if (!sidebar) return;
        try {
            const events = await this.fetchRmMatches(false, 7, 90);
            const now = new Date();
            const next = events
                .filter(e => e.status !== "FINISHED" && e.rawDate && new Date(e.rawDate) >= now)
                .sort((a, b) => new Date(a.rawDate) - new Date(b.rawDate))
                .slice(0, 1);
            sidebar.innerHTML = next.length
                ? next.map(f => this.renderMatchCard(f, "Real Madrid")).join('')
                : `<div class="empty-state">No upcoming fixture found.</div>`;
        } catch (err) {
            console.warn("ESPN homepage fetch failed for the 'Next Up' fixture, showing sample data instead:", err);
            const data = this.mockData["Real Madrid"];
            if (sidebar && data) sidebar.innerHTML = data.fixtures.map(f => this.renderMatchCard(f, "Real Madrid")).join("");
        }
    }

    /* ---- SAMPLE-DATA LOADERS (fallback on fetch failure) ------------------ */
    loadRmOverview() {
        const fixturesEl = document.getElementById("rm-fixtures-container");
        const resultsEl = document.getElementById("rm-results-container");
        const data = this.mockData["Real Madrid"];
        if (!data) return;

        if (fixturesEl) {
            fixturesEl.innerHTML = data.fixtures.length
                ? data.fixtures.map(f => this.renderMatchCard(f, "Real Madrid")).join('')
                : `<div class="empty-state">No fixtures scheduled right now.</div>`;
        }
        if (resultsEl) {
            resultsEl.innerHTML = data.results.map(r => this.renderMatchCard(
                { home: r.home, away: r.away, score: r.score, time: "Full-time", venue: r.venue, status: "FINISHED" }, "Real Madrid"
            )).join('');
        }
    }

    /* ---- STARTING XI + BENCH (hand-kept, see RM_MATCH_LINEUPS above) ----
       Builds the pitch (+ bench, if given) for ONE specific match's lineup
       and returns it as an HTML string, for injection straight into that
       match's modal (see openMatchModal below). No DOM query here, no
       fetch — nothing to get stuck on a stale "showing an example" message
       the way the old live-fetched version could. Returns '' (renders
       nothing) if that match has no RM_MATCH_LINEUPS entry yet.
    ------------------------------------------------------------------ */
    buildLineupHtml(lineup) {
        if (!lineup || !lineup.players || !lineup.players.length) return '';

        const playerCard = p => {
            const photo = RM_PLAYER_PHOTOS[p.name];
            const avatarStyle = photo ? ` style="background-image:url('${this.escapeHtml(photo)}')"` : '';
            const avatarInner = photo
                ? `<span class="avatar-num">${p.number}</span>`
                : `<span class="avatar-fallback-num">${p.number}</span>`;
            return `
                <div class="player-card ${p.posClass}">
                    <span class="player-avatar${photo ? '' : ' player-avatar--no-photo'}"${avatarStyle}>${avatarInner}</span>
                    <span class="player-name">${this.escapeHtml(p.name)}</span>
                </div>`;
        };

        const benchHtml = (lineup.bench && lineup.bench.length) ? `
            <div class="lineup-bench">
                <span class="section-label">Bench</span>
                <ul class="bench-list">
                    ${lineup.bench.map(b => `<li><span class="bench-num">${b.number ?? ''}</span>${this.escapeHtml(b.name)}</li>`).join('')}
                </ul>
            </div>` : '';

        return `
            <div class="lineup-block">
                <span class="modal-synopsis-label">Starting XI — ${this.escapeHtml(lineup.formation)}</span>
                <div class="pitch-container">
                    <div class="pitch">
                        <div class="pitch-line center-line"></div>
                        <div class="pitch-circle"></div>
                        ${lineup.players.map(playerCard).join('')}
                    </div>
                </div>
                ${benchHtml}
            </div>`;
    }

    // Hand-kept (see RM_SQUAD_STATS above) — no fetch, so nothing here can
    // come back capped at an old season or listing players who've since
    // left the club, the way the old API-Football version always did.
    renderRmSquadStats() {
        const el = document.getElementById("rm-squad-stats-container");
        const introEl = document.getElementById("rm-stats-intro");
        if (introEl) introEl.textContent = "Goals and assists this season across all competitions, updated after each match.";
        if (!el) return;

        const rows = [...RM_SQUAD_STATS].sort((a, b) => (b.goals - a.goals) || (b.assists - a.assists));
        el.innerHTML = rows.length ? `
            ${this.buildSquadStatsChartSvg(rows)}
            <div class="table-wrapper">
                <table class="standings-table">
                    <thead><tr><th style="text-align:left;">Player</th><th>Pos</th><th>Goals</th><th>Assists</th></tr></thead>
                    <tbody>
                        ${rows.map(r => `<tr><td class="team-cell">${this.escapeHtml(r.player)}</td><td>${r.pos}</td><td><strong>${r.goals}</strong></td><td>${r.assists}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>` : `<div class="empty-state">No goals or assists logged yet this season.</div>`;
    }

    // Horizontal grouped-bar chart (goals + assists per player), built as a
    // plain SVG string — no chart library. viewBox uses a fixed virtual
    // coordinate system (chartW below) and scales to the container via
    // CSS (width:100%), so it stays responsive without measuring the DOM.
    buildSquadStatsChartSvg(rows) {
        if (!rows || !rows.length) return '';
        const maxVal = Math.max(1, ...rows.flatMap(r => [r.goals, r.assists]));
        const chartW = 600;
        const labelW = 148;
        const valueW = 30;
        const barAreaW = chartW - labelW - valueW;
        const rowH = 44;
        const barH = 13;
        const gap = 5;
        const topPad = 8;
        const totalH = topPad * 2 + rows.length * rowH;
        const scale = v => (v / maxVal) * barAreaW;

        const rowsSvg = rows.map((r, i) => {
            const rowCenter = topPad + i * rowH + rowH / 2;
            const goalsW = Math.max(scale(r.goals), r.goals > 0 ? 2 : 0);
            const assistsW = Math.max(scale(r.assists), r.assists > 0 ? 2 : 0);
            const goalsY = rowCenter - barH - gap / 2;
            const assistsY = rowCenter + gap / 2;
            return `
                <g>
                    <text x="${labelW - 10}" y="${rowCenter + 4}" text-anchor="end" class="chart-player-label">${this.escapeHtml(r.player)}</text>
                    <rect x="${labelW}" y="${goalsY}" width="${goalsW}" height="${barH}" rx="2" class="chart-bar-goals"></rect>
                    <text x="${labelW + goalsW + 6}" y="${goalsY + barH - 2}" class="chart-value-label">${r.goals}</text>
                    <rect x="${labelW}" y="${assistsY}" width="${assistsW}" height="${barH}" rx="2" class="chart-bar-assists"></rect>
                    <text x="${labelW + assistsW + 6}" y="${assistsY + barH - 2}" class="chart-value-label">${r.assists}</text>
                </g>`;
        }).join('');

        return `
            <div class="stat-chart-wrapper">
                <div class="chart-legend">
                    <span class="legend-item"><span class="legend-swatch legend-swatch--goals"></span>Goals</span>
                    <span class="legend-item"><span class="legend-swatch legend-swatch--assists"></span>Assists</span>
                </div>
                <svg viewBox="0 0 ${chartW} ${totalH}" class="stat-bar-chart" role="img" aria-label="Goals and assists per player this season">
                    ${rowsSvg}
                </svg>
            </div>`;
    }

    // Line chart for RM's goals-for/goals-against across the finished
    // matches of the season so far (ascending, oldest to newest). Same
    // plain-SVG approach as buildSquadStatsChartSvg above — no library,
    // scales via viewBox. Needs at least 2 points to draw a line; the
    // caller (loadRmOverviewLive) shows a placeholder instead if there
    // aren't enough matches yet. X-axis labels are the opponent's name —
    // fine while the match count stays modest (a handful of league
    // games); if the season list grows long, this is the spot to revisit
    // for label rotation/thinning.
    buildGoalsTrendSvg(points) {
        if (!points || points.length < 2) return '';
        const chartW = 640;
        const chartH = 230;
        const padL = 30, padR = 16, padT = 16, padB = 44;
        const innerW = chartW - padL - padR;
        const innerH = chartH - padT - padB;
        const maxVal = Math.max(1, ...points.flatMap(p => [p.gf, p.ga]));
        const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
        const xAt = i => padL + i * stepX;
        const yAt = v => padT + innerH - (v / maxVal) * innerH;

        const linePath = key => points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p[key]).toFixed(1)}`).join(' ');

        const gridVals = [...new Set([0, Math.round(maxVal / 2), maxVal])];
        const gridLines = gridVals.map(v => `
            <line x1="${padL}" y1="${yAt(v).toFixed(1)}" x2="${chartW - padR}" y2="${yAt(v).toFixed(1)}" class="chart-gridline"></line>
            <text x="${padL - 8}" y="${(yAt(v) + 3.5).toFixed(1)}" text-anchor="end" class="chart-axis-label">${v}</text>
        `).join('');

        const dots = key => points.map((p, i) =>
            `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p[key]).toFixed(1)}" r="4" class="chart-dot chart-dot--${key}"><title>${this.escapeHtml(p.opponent)}: ${p[key]}</title></circle>`
        ).join('');

        const xLabels = points.map((p, i) =>
            `<text x="${xAt(i).toFixed(1)}" y="${chartH - padB + 20}" text-anchor="middle" class="chart-axis-label chart-axis-label--x">${this.escapeHtml(p.opponent)}</text>`
        ).join('');

        return `
            <div class="stat-chart-wrapper">
                <div class="chart-legend">
                    <span class="legend-item"><span class="legend-swatch legend-swatch--gf"></span>Goals For</span>
                    <span class="legend-item"><span class="legend-swatch legend-swatch--ga"></span>Goals Against</span>
                </div>
                <svg viewBox="0 0 ${chartW} ${chartH}" class="stat-trend-chart" role="img" aria-label="Goals for and against by match this season">
                    ${gridLines}
                    <path d="${linePath('gf')}" class="chart-line chart-line--gf" fill="none"></path>
                    <path d="${linePath('ga')}" class="chart-line chart-line--ga" fill="none"></path>
                    ${dots('gf')}
                    ${dots('ga')}
                    ${xLabels}
                </svg>
            </div>`;
    }

    // Builds the {opponent, gf, ga} points buildGoalsTrendSvg needs from
    // finished RM matches (ascending). match.score is always "H - A" for
    // a FINISHED match (see mapEspnEvent) — home/away determined by
    // comparing homeId to Real Madrid's own ESPN id.
    renderRmGoalsTrend(finishedAscending) {
        const el = document.getElementById("rm-goals-trend-container");
        if (!el) return;
        const rmId = String(ESPN_CONFIG.realMadridTeamId);
        const points = finishedAscending
            .filter(m => m.score && m.score.includes(' - '))
            .map(m => {
                const isHome = String(m.homeId) === rmId;
                const [s1, s2] = m.score.split(' - ').map(n => parseInt(n, 10));
                return {
                    opponent: isHome ? m.away : m.home,
                    gf: isHome ? s1 : s2,
                    ga: isHome ? s2 : s1
                };
            })
            .filter(p => Number.isFinite(p.gf) && Number.isFinite(p.ga));

        el.innerHTML = points.length >= 2
            ? this.buildGoalsTrendSvg(points)
            : `<div class="empty-state">Trend chart will appear once a few matches are in.</div>`;
    }

    /* ---- RENDER HELPERS ---------------------------------------- */
    // Compact goal/card line for a match card: "⚽ Saka 23' · 🟨 Yirenkyi 27'".
    // Caps at 6 so a blowout doesn't take over the card; full list goes in
    // the modal instead. Sample data has no .events, so this quietly no-ops.
    formatEventsStrip(events, limit) {
        if (!events || !events.length) return '';
        const shown = limit ? events.slice(0, limit) : events;
        const icon = { goal: '⚽', yellow: '🟨', red: '🟥' };
        const items = shown.map(e => {
            const tag = e.ownGoal ? ' (OG)' : (e.penalty ? ' (pen)' : '');
            return `${icon[e.type] || '⚽'} ${this.escapeHtml(e.player)} ${e.minute}${tag}`;
        });
        const extra = limit && events.length > limit ? ` +${events.length - limit} more` : '';
        return items.join(' · ') + extra;
    }

    renderMatchCard(match, leagueKey) {
        // NOTE: this attribute MUST use double quotes, not single quotes.
        // encodeURIComponent leaves apostrophes (') unescaped by spec — so
        // any text containing one (e.g. a synopsis with "Mourinho's") would
        // prematurely close a single-quoted attribute and corrupt the
        // surrounding HTML, silently breaking that card's click-to-expand.
        // This was a real bug: the one synopsis on the site so far contains
        // "Mourinho's", which is exactly what broke it.
        const payload = encodeURIComponent(JSON.stringify({ ...match, league: leagueKey }));
        const baseTime = match.isLive
            ? `<span class="live-pill">${match.statusLabel || 'LIVE'}</span>`
            : (match.statusLabel || match.time || "Full-time");
        // Hand-kept Real Madrid reports carry their competition (La Liga /
        // Champions League) + matchday, so a card says what it is without a click.
        const compTag = match.competition
            ? ` · ${this.escapeHtml(match.competition)}${(match.matchday !== undefined && match.matchday !== null) ? ` · Matchday ${match.matchday}` : ''}`
            : '';
        const timeLabel = baseTime + compTag;

        const eventsStrip = this.formatEventsStrip(match.events, 6);
        const eventsBlock = eventsStrip ? `<div class="match-events-strip">${eventsStrip}</div>` : '';

        let synopsisBlock = '';
        if (leagueKey === "Real Madrid" && match.status === "FINISHED") {
            if (match.synopsis) {
                // Only a short teaser lives on the card itself — the full
                // write-up (which can run long) shows in the modal when the
                // card is clicked/tapped, same as everything else on it.
                synopsisBlock = `
                    <div class="match-synopsis">
                        <span class="match-synopsis-label">Match Synopsis</span>
                        <p>${this.escapeHtml(this.truncateSynopsis(match.synopsis))}</p>
                        <span class="match-synopsis-cta">Tap to read the full write-up →</span>
                    </div>`;
            } else if (match.id) {
                // Visitor-facing text stays friendly; the match ID (what you'd
                // use as a key in RM_MATCH_SYNOPSES) is in the hover tooltip.
                synopsisBlock = `<div class="match-synopsis-hint" title="match ID ${this.escapeHtml(match.id)}">Match write-up coming soon</div>`;
            }
        }

        return `
            <div class="match-card" tabindex="0" role="button" data-match="${payload}">
                <div class="match-time">${timeLabel}</div>
                <div class="match-teams">
                    <span class="teams-name">${match.home}<span class="match-score">${match.score}</span>${match.away}</span>
                </div>
                ${eventsBlock}
                ${synopsisBlock}
            </div>
        `;
    }

    renderScorersTable(scorers) {
        if (!scorers.length) {
            return `<div class="empty-state">No scorer data returned right now.</div>`;
        }
        // If no row has assists data, leave the column out instead of showing a column of dashes.
        const hasAssists = scorers.some(s => s.assists != null);
        return `
            <div class="table-wrapper">
                <table class="standings-table">
                    <thead>
                        <tr><th style="text-align:left;">Player</th><th style="text-align:left;">Team</th><th>Goals</th>${hasAssists ? '<th>Assists</th>' : ''}</tr>
                    </thead>
                    <tbody>
                        ${scorers.map(s => `
                            <tr>
                                <td class="team-cell">${s.player}</td>
                                <td>${s.team}</td>
                                <td><strong>${s.goals}</strong></td>
                                ${hasAssists ? `<td>${s.assists ?? '—'}</td>` : ''}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderStandingsTable(standings, highlightTeam) {
        return `
            <div class="table-wrapper">
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th>Pos</th><th style="text-align:left;">Team</th><th>MP</th>
                            <th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${standings.map(s => `
                            <tr class="${s.team === highlightTeam ? 'highlight-row' : ''}">
                                <td>${s.pos}</td>
                                <td class="team-cell">${s.team}</td>
                                <td>${s.mp}</td>
                                <td>${s.w ?? '—'}</td>
                                <td>${s.d ?? '—'}</td>
                                <td>${s.l ?? '—'}</td>
                                <td>${s.gd ?? '—'}</td>
                                <td><strong>${s.pts}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // Flattens a (possibly multi-paragraph) synopsis into a one-line teaser
    // for the compact match card. The full text still renders in the modal.
    truncateSynopsis(text, maxLen = 140) {
        const flat = String(text).replace(/\s+/g, ' ').trim();
        if (flat.length <= maxLen) return flat;
        return flat.slice(0, maxLen).replace(/\s+\S*$/, '') + '…';
    }

    /* ---- MATCH DETAIL MODAL ---------------------------------------- */
    setupModal() {
        const modal = document.getElementById("match-modal");
        if (!modal) return;

        document.addEventListener("click", (e) => {
            const card = e.target.closest("[data-match]");
            if (card) this.openMatchModal(card.getAttribute("data-match"));
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                const card = e.target.closest("[data-match]");
                if (card) {
                    e.preventDefault();
                    this.openMatchModal(card.getAttribute("data-match"));
                }
            }
            if (e.key === "Escape") this.closeMatchModal();
        });

        modal.addEventListener("click", (e) => {
            if (e.target === modal) this.closeMatchModal();
        });
        modal.querySelectorAll(".modal-close").forEach(btn =>
            btn.addEventListener("click", () => this.closeMatchModal())
        );
    }

    openMatchModal(payload) {
        const modal = document.getElementById("match-modal");
        const content = document.getElementById("modal-details-content");
        if (!modal || !content) return;

        let match;
        try { match = JSON.parse(decodeURIComponent(payload)); } catch (err) { return; }

        const statusRow = match.isLive
            ? `<div class="modal-detail-row"><span>Status</span><span class="live-pill">${match.statusLabel || 'LIVE'}</span></div>`
            : (match.statusLabel ? `<div class="modal-detail-row"><span>Status</span><span>${match.statusLabel}</span></div>` : '');

        const halftimeRow = match.halftime
            ? `<div class="modal-detail-row"><span>Half-time</span><span>${match.halftime}</span></div>` : '';

        const stageRow = (match.matchday !== undefined && match.matchday !== null)
            ? `<div class="modal-detail-row"><span>Matchday</span><span>${match.matchday}</span></div>`
            : (match.stage ? `<div class="modal-detail-row"><span>Stage</span><span>${this.formatStage(match.stage)}</span></div>` : '');

        const groupRow = match.group ? `<div class="modal-detail-row"><span>Group</span><span>${match.group}</span></div>` : '';

        const eventsRow = (match.events && match.events.length) ? `
            <ul class="match-report-timeline">
                ${match.events.map(e => {
                    const icon = e.type === "goal" ? "⚽" : (e.type === "red" ? "🟥" : "🟨");
                    const tag = e.ownGoal ? " (OG)" : (e.penalty ? " (pen)" : "");
                    const side = e.teamSide === "home" ? match.home : (e.teamSide === "away" ? match.away : "");
                    return `<li><strong>${e.minute}</strong> ${icon} ${this.escapeHtml(e.player)}${tag}${side ? ` — ${this.escapeHtml(side)}` : ""}</li>`;
                }).join('')}
            </ul>` : '';

        // Header photo (RM_MATCH_PHOTOS) renders above everything else in
        // the synopsis block — a single action shot for that match. Starting
        // XI (RM_MATCH_LINEUPS) renders next, then the write-up itself. Any
        // of the three can be present without the others (a match might
        // have a lineup but no write-up yet, a photo but no lineup, etc),
        // so the wrapper only appears when at least one exists.
        const lineupHtml = match.lineup ? this.buildLineupHtml(match.lineup) : '';
        const photoHtml = match.photo
            ? `<img class="modal-synopsis-photo" src="${this.escapeHtml(match.photo)}" alt="${this.escapeHtml(match.home)} vs ${this.escapeHtml(match.away)}">`
            : '';
        const synopsisRow = (match.synopsis || lineupHtml || photoHtml)
            ? `<div class="modal-synopsis">
                   ${photoHtml}
                   ${match.synopsis ? '<span class="modal-synopsis-label">Match Synopsis</span>' : ''}
                   ${lineupHtml}
                   ${match.synopsis ? `<p>${this.escapeHtml(match.synopsis)}</p>` : ''}
               </div>`
            : '';

        const fixtureTitle = (match.score && match.score !== "VS")
            ? `${match.home} ${match.score} ${match.away}`
            : `${match.home} vs ${match.away}`;

        content.innerHTML = `
            <div class="modal-competition">${match.competition || match.league || "Match Details"}</div>
            <div class="modal-fixture">${fixtureTitle}</div>
            ${statusRow}
            <div class="modal-detail-row"><span>Kickoff</span><span>${match.time || "Full-time"}</span></div>
            <div class="modal-detail-row"><span>Score</span><span>${match.score}</span></div>
            ${halftimeRow}
            ${stageRow}
            ${groupRow}
            ${match.venue ? `<div class="modal-detail-row"><span>Venue</span><span>${match.venue}</span></div>` : ''}
            ${eventsRow}
            ${synopsisRow}
        `;

        modal.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    closeMatchModal() {
        const modal = document.getElementById("match-modal");
        if (!modal) return;
        modal.classList.remove("active");
        document.body.style.overflow = "";
    }
}

/* ==========================================================================
   COMPETITION HUB
   Powers the Premier League, UCL, and La Liga pages: round-by-round
   browsing with ← → arrows (grouped from ESPN's season calendar — see
   buildRounds/buildStageRounds), a full always-current league table
   (ESPN), a hand-kept Top Scorers list (see LEAGUE_TOP_SCORERS), and live
   polling while a match in the visible round is in progress.
   ========================================================================== */
class CompetitionHub {
    constructor(app, config) {
        this.app = app;
        this.espnLeague = config.espnLeague;
        this.leagueKey = config.leagueKey;
        this.fixturesEl = document.getElementById(config.fixturesId);
        this.standingsEl = document.getElementById(config.standingsId);
        this.scorersEl = document.getElementById(config.scorersId);
        this.statusEl = document.getElementById(config.statusId);
        this.labelEl = document.getElementById(config.labelId);
        this.prevBtn = document.getElementById(config.prevId);
        this.nextBtn = document.getElementById(config.nextId);
        this.refreshBtn = document.getElementById(config.refreshId);
        this.rounds = [];
        this.roundIndex = 0;
        this.pollTimer = null;
    }

    async init() {
        if (this.prevBtn) this.prevBtn.addEventListener("click", () => this.go(-1));
        if (this.nextBtn) this.nextBtn.addEventListener("click", () => this.go(1));
        if (this.refreshBtn) this.refreshBtn.addEventListener("click", () => this.loadRound(true));

        if (this.fixturesEl) this.fixturesEl.innerHTML = this.app.skeletonBlock(3);
        if (this.standingsEl) this.standingsEl.innerHTML = this.app.skeletonBlock(6);
        if (this.scorersEl) this.scorersEl.innerHTML = this.app.skeletonBlock(5);
        if (this.statusEl) this.statusEl.textContent = "Status: Fetching from ESPN…";

        try {
            let seasonScoreboard;
            try {
                seasonScoreboard = await this.app.fetchEspn(this.app.espnScoreboardUrl(this.espnLeague));
            } catch (firstErr) {
                // Plain request failed — the year form (dates=2026) still
                // works on ESPN and carries the same season calendar.
                console.warn(`Plain scoreboard failed for ${this.leagueKey}, trying the year form:`, firstErr);
                seasonScoreboard = await this.app.fetchEspn(
                    this.app.espnScoreboardUrl(this.espnLeague, String(new Date().getUTCFullYear()), 1)
                );
            }
            this.rounds = await this.app.buildRounds(seasonScoreboard, this.espnLeague);

            const now = new Date();
            let idx = this.rounds.findIndex(r => r.end >= now);
            if (idx === -1) idx = Math.max(this.rounds.length - 1, 0);
            this.roundIndex = idx;

            await this.loadRound();
        } catch (err) {
            console.warn(`ESPN fetch failed for ${this.leagueKey}:`, err);
            this.showFixturesUnavailable();
            this.loadStandings();
            this.loadScorers();
            return;
        }

        this.loadStandings();
        this.loadScorers();
    }

    async loadRound(forceRefresh = false) {
        if (!this.rounds.length) return;
        const round = this.rounds[this.roundIndex];
        if (this.labelEl) this.labelEl.textContent = this.app.formatRoundLabel(round);
        if (this.prevBtn) this.prevBtn.disabled = this.roundIndex === 0;
        if (this.nextBtn) this.nextBtn.disabled = this.roundIndex === this.rounds.length - 1;
        if (this.fixturesEl) this.fixturesEl.innerHTML = this.app.skeletonBlock(3);

        try {
            // Widen by a day each side so a match near midnight in the
            // visitor's timezone isn't trimmed off (ranges are blocked by
            // ESPN now — see fetchEspnWindow).
            const winStart = new Date(round.start); winStart.setUTCDate(winStart.getUTCDate() - 1);
            const winEnd = new Date(round.end); winEnd.setUTCDate(winEnd.getUTCDate() + 1);
            const data = await this.app.fetchEspnWindow(this.espnLeague, winStart, winEnd, forceRefresh);
            const events = (data.events || []).map(e => this.app.mapEspnEvent(e))
                .sort((a, b) => new Date(a.rawDate) - new Date(b.rawDate));

            if (this.fixturesEl) {
                this.fixturesEl.innerHTML = events.length
                    ? events.map(m => this.app.renderMatchCard(m, this.leagueKey)).join('')
                    : `<div class="empty-state">No matches found for this window.</div>`;
            }
            const count = events.length;
            if (this.statusEl) this.statusEl.textContent = `Status: Synced with ESPN (${count} match${count === 1 ? '' : 'es'} loaded)`;
            this.manageLivePolling(events);
        } catch (err) {
            console.warn(`ESPN round fetch failed for ${this.leagueKey}:`, err);
            if (this.fixturesEl) this.fixturesEl.innerHTML = `<div class="empty-state">Couldn't load this window right now — try Refresh.</div>`;
            if (this.statusEl) this.statusEl.textContent = "Status: ESPN fetch failed";
        }
    }

    async loadStandings() {
        if (!this.standingsEl) return;
        try {
            const data = await this.app.fetchEspn(this.app.espnStandingsUrl(this.espnLeague));
            const table = this.app.extractEspnStandingsEntries(data).map(e => this.app.mapEspnStandingsRow(e));
            this.standingsEl.innerHTML = this.app.renderStandingsTable(table, null);
        } catch (err) {
            console.warn(`ESPN standings failed for ${this.leagueKey}:`, err);
            this.standingsEl.innerHTML = `<div class="empty-state">Standings unavailable right now.</div>`;
        }
    }

    loadScorers() {
        if (!this.scorersEl) return;
        this.app.renderTopScorersInto(
            this.scorersEl,
            this.scorersEl.id.replace("-container", "-heading"),
            "Top Scorers",
            this.leagueKey
        );
    }

    go(delta) {
        const next = this.roundIndex + delta;
        if (next < 0 || next >= this.rounds.length) return;
        this.roundIndex = next;
        this.loadRound();
    }

    manageLivePolling(events) {
        if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
        const isLive = events.some(m => m.isLive);
        if (isLive) {
            if (this.statusEl) this.statusEl.textContent = "Status: Live — updating every 60 seconds";
            this.pollTimer = setInterval(() => this.loadRound(true), 60000);
        }
    }

    // Fixtures are down but the table (a different ESPN endpoint) still works,
    // so say so honestly instead of showing made-up sample matches.
    showFixturesUnavailable() {
        if (this.labelEl) this.labelEl.textContent = "Unavailable";
        if (this.prevBtn) this.prevBtn.disabled = true;
        if (this.nextBtn) this.nextBtn.disabled = true;
        if (this.fixturesEl) this.fixturesEl.innerHTML = `<div class="empty-state">Fixtures are temporarily unavailable from the data provider. The league table is still live.</div>`;
        if (this.statusEl) this.statusEl.textContent = "Status: Fixtures unavailable";
    }

    loadSample() {
        const data = this.app.mockData[this.leagueKey];
        if (!data) return;
        if (this.labelEl) this.labelEl.textContent = data.matchdayLabel || "Sample";
        if (this.prevBtn) this.prevBtn.disabled = true;
        if (this.nextBtn) this.nextBtn.disabled = true;
        if (this.fixturesEl) this.fixturesEl.innerHTML = data.fixtures.map(f => this.app.renderMatchCard(f, this.leagueKey)).join('');
        if (this.standingsEl) this.standingsEl.innerHTML = this.app.renderStandingsTable(data.standings, null);
        if (this.scorersEl) {
            this.scorersEl.innerHTML = data.scorers
                ? this.app.renderScorersTable(data.scorers)
                : `<div class="empty-state">Sample data — connect live data to see real scorers.</div>`;
        }
        if (this.statusEl) this.statusEl.textContent = "Status: Showing sample data";
    }
}

const app = new Beyond90App();
