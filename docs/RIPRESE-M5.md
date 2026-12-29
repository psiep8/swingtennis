# Riprese M5 — foglio pratico per registrare i movimenti (29/12/2026)

Serve per la parte di M5 che non si fa in codice: le clip nuove dei passi e dei colpi (`docs/MOVIMENTO-REALE.md` §4). Prima si registra, poi si sceglie come convertire i video in movimento (Pose2Sim, FreeMoCap o altro; le licenze degli strumenti e dei modelli si controllano prima).

## Cosa serve

- Una persona che gioca (va bene anche livello amatoriale), con scarpe da tennis, maglietta e pantaloncini o leggings aderenti. Niente giacca larga, cappello o gonna ampia.
- **2–3 telefoni fissi** su treppiede o appoggio stabile, alla stessa altezza (circa 1,1–1,3 m), a 4–6 m di distanza: uno di fronte, uno di lato, il terzo dietro o in diagonale. Se possibile registrano tutti per tutta la sessione, senza fermarli, con l'ora di sistema uguale.
- **60 fps o più** (1080p va bene; se il telefono arriva a 120 fps, meglio). Luce: giorno all'aperto o palazzetto ben illuminato, sole non in faccia all'obiettivo. Campo con almeno 3–4 m liberi dietro e di lato.
- Una racchetta, una borsa o dei coni per segnare 1, 2, 3, 4 e 6 m. Per i colpi: palla lanciata a mano o colpi a vuoto, senza scambio.
- Un'ora di tempo, con pause. Un foglio per segnare l'ora di inizio di ogni voce.

## Come si registra

- Prima e dopo ogni voce: **2 secondi da fermo**, così si taglia facile. Chi riprende non entra mai in campo.
- **5 ripetizioni** per voce. Per i movimenti: 5 a destra e 5 a sinistra. Per i colpi: 5 per tipo, sia di diritto sia di rovescio quando ha senso; il servizio 5 per tipo con il lancio.
- Si segna su un foglio: ora di inizio, nome della voce, numero di ripetizione. Alla fine si copiano i file **originali** (non compressi da WhatsApp) con nomi tipo `01_split_dx_1.mp4`.

| # | Voce | Cosa fare |
|---|---|---|
| 1 | Attesa e split step | posizione pronta, 5 salti di split con 1–2 s di pausa |
| 2 | Shuffle di 1, 2, 3 m | passo laterale senza incrociare i piedi, andata e ritorno, a destra e a sinistra |
| 3 | Incrocio, corsa e frenata di 4 e 6 m | partenza da fermo, passo incrociato, corsa, frenata di 2–3 passi, ritorno all'attesa; a destra e a sinistra |
| 4 | Recupero dal lato | dopo un colpo immaginario, corsa e passi di rientro verso il centro, a destra e a sinistra |
| 5 | Arretramento per il pallonetto | corsa indietro a passi incrociati, fermata, colpo sopra la testa immaginario, ritorno avanti |
| 6 | Diritto | aperto, quadrato, in corsa, in allungo: 5 per tipo |
| 7 | Rovescio | topspin e slice: 5 per tipo, a due mani e a una mano dove possibile |
| 8 | Servizio | piatto, slice, kick: 5 per tipo con il lancio della palla |
| 9 | Volée e smash | volée alta, volée bassa, smash: 5 per tipo, vicino a una linea (la rete se c'è, altrimenti un nastro a terra); per lo smash qualche pallonetto lanciato |

## Consenso scritto (modello da firmare)

> Con il presente foglio, [nome e cognome], nato/a il [data], acconsento alla registrazione video della mia attività sportiva durante la sessione del [data] e all'uso dei soli dati di movimento (posizioni del corpo nel tempo) ricavati da queste registrazioni per realizzare le animazioni del gioco Tennis Phone. I video originali restano fuori dal gioco e non vengono pubblicati; non vengono usati il mio volto né la mia somiglianza. Posso chiedere in qualsiasi momento la cancellazione dei dati. Luogo e data: ____________ Firma: ____________
>
> Se la persona è minorenne, firma chi esercita la responsabilità genitoriale.

Il foglio firmato lo conserva chi cura il progetto (non va nel repository pubblico). Della sessione si scrive una riga in `assets/CREDITS.md`: «movimenti registrati dal vivo il [data], su consenso scritto».

## Dopo la registrazione

- I file originali restano fuori dal repository, in una cartella con il foglio firmato e il registro delle voci.
- Le clip già in gioco restano dove sono (Tennis-MoCap per i colpi da fermo, 100STYLE per camminata e corsetta indietro, Quaternius per corsa e attesa): si sostituiscono solo se una clip registrata è migliore, dopo averle guardate a 0,25×.
- Non si ricavano movimenti da trasmissioni TV o dal video del gioco di riferimento.
