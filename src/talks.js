// Samtalene mellom Jonas og Lydia. Fasit: docs/HISTORIE.md
// Hver samtale: id, by (makkeren som begynner), b (samhold), m (fullførte oppdrag), at (når den passer), t (replikker) og a (svar).
// 'L: ' og 'J: ' forteller hvem som snakker. Et svar er [knappen, replikkene etterpå, ekstra samhold].
// Regler: ingen sier før oppdrag 5 er fullført at Mammon var trommisen, og Oslo-tilbudet er ukjent for Lydia før oppdrag 11 er fullført.
const T = [], talk = (id, by, { b = [0, 100], m = [0, 12], at = null }, t, a) => T.push({ id, by, b, m, at, t, a });
export const TALKS = T;

// ---------- Lydia begynner, spilleren er Jonas ----------
talk('l-bag', 'L', { b: [0, 34], m: [0, 4] }, ['L: Én bag. Sju år, og alt du eier får plass i én bag.'], [
  ['Resten er minner', ['L: De veier ingenting på bussen. Merkelig nok.'], 1],
  ['Og en gitar uten strenger', ['L: Så du tok med deg et instrument du ikke kan spille på.', 'J: Når du sier det høyt, høres det dumt ut.', 'L: Jeg sier det gjerne en gang til.'], 1],
  ['Jeg reiser lett', ['L: Ja. Det var alltid det du var best på.'], 0]]);
talk('l-telefon', 'L', { b: [0, 44], m: [1, 4] }, ['L: Kan jeg spørre om noe? Virker telefonene i Oslo?'], [
  ['De virker', ['L: Ok. Da vet jeg det.', 'J: Jeg visste ikke hva jeg skulle si.', 'L: «Hei» hadde holdt lenge.'], 1],
  ['Jeg skrev, men sendte ikke', ['L: Hvor mange?', 'J: Telefonen ber meg rydde.', 'L: … Idiot.'], 1],
  ['Dårlig dekning', ['L: I sju år. Stakkars deg.'], 0]]);
talk('l-rommet', 'L', { b: [0, 60], m: [0, 5], at: (c) => c.near('home', 45) || c.room('home') }, ['L: Rommet ditt står som før. Jeg har ikke ryddet. Jeg har bare lukket døra.'], [
  ['Takk for at du lot det stå', ['L: Ikke takk meg. Det lukter gitarkasse der inne.'], 1],
  ['Også plakatene?', ['L: Også plakatene. Du får forklare dem for Vår Herre selv.'], 1]]);
talk('l-bulk', 'L', { at: (c) => c.recent('krasj', 50) }, ['L: Er det sånn dere kjører i Oslo?'], [
  ['I Oslo tar vi trikken', ['L: Da håper jeg de har gode skinner.'], 1],
  ['Den lyktestolpen var ny', ['L: Den er eldre enn deg. Og mer pålitelig.', 'J: Au.', 'L: Det var det stolpen sa også.'], 1],
  ['Vil du heller kjøre?', ['L: Endelig et fornuftig spørsmål.'], 1]]);
talk('l-vafler', 'L', { b: [0, 69], m: [2, 12] }, ['L: Vet du hvor mange vafler jeg har stekt på sju år?'], [
  ['Tusen?', ['L: Tusen gikk med til den første dugnaden. Vi er oppe i femten tusen.', 'J: Det er flere vafler enn jeg har hatt tilhørere.', 'L: Vaflene klaget mindre.'], 1],
  ['Færre enn du burde?', ['L: Flere. Mye flere. Neste runde er din.'], 1],
  ['Telte du dem?', ['L: Hver eneste. Det var ingen andre å snakke med ved jernet.'], 2]]);
talk('l-koret', 'L', { b: [0, 80], m: [3, 12] }, ['L: Du så koret. Da jeg overtok, var vi fire. Og den ene var vaktmesteren.'], [
  ['Du har bygd det helt selv', ['L: Birger bar stolene. Men ja. Ganske mye selv.', 'J: Det hørtes. På en god måte.'], 2],
  ['Synger vaktmesteren ennå?', ['L: Han er bass. Han vet det bare ikke.'], 1],
  ['Skulle ønske jeg hadde vært her', ['L: Du er her nå. Neste øvelse er tirsdag. Ta med blyant.'], 2]]);
talk('l-oslo', 'L', { b: [15, 60], m: [1, 9] }, ['L: Hva gjorde du egentlig der? I Oslo.'], [
  ['Sang i bryllup', ['L: Det er da fint?', 'J: Det var samme låt hver gang. Og aldri mitt eget bryllup.', 'L: Det var … mer informasjon enn jeg ba om.'], 1],
  ['Sto i kø', ['L: For hva da?', 'J: Etter hvert var det litt uklart.'], 1],
  ['Savnet dette', ['L: Fjorden?', 'J: Fjorden også.', 'L: Hm.'], 2]]);
talk('l-stjerne', 'L', { b: [20, 70], m: [1, 9] }, ['L: Ble du det, da? Stjerne?'], [
  ['Nei', ['L: Det var et kort svar til deg å være.', 'J: Jeg har øvd på det lange. Det ble ikke bedre.', 'L: Kort er fint.'], 2],
  ['Jeg var på radio én gang', ['L: Jeg vet. Jeg hørte det.', 'J: Det var klokka fire om natta.', 'L: Ja. Det var det.'], 2],
  ['Definer stjerne', ['L: En som lyser for andre, sier Bodil.', 'J: Da er det du som er det.', 'L: Ikke vær teit. Fortsett.'], 1]]);
talk('l-konsert', 'L', { b: [20, 89] }, ['L: Husker du den første konserten med bandet?', 'J: Tre på scenen og to i salen.', 'L: Og den ene var Bodil.'], [
  ['Hun klappet for ti', ['L: Hun klapper fremdeles sånn. Du hører det når du lytter.'], 1],
  ['Den andre ventet på bussen', ['L: Han ble til siste låt! Bussen gikk, og han ble.', 'J: Det er den beste anmeldelsen vi har fått.'], 2],
  ['Låtene dine var gode', ['L: Teksten rimte på «hjerte» fire ganger.', 'J: Vi hadde mye av det.'], 2]]);
talk('l-tredje', 'L', { b: [15, 70], m: [1, 4] }, ['L: Du har ikke spurt om han som spilte trommer.'], [
  ['Hvordan har han det?', ['L: Han … klarer seg. Spør meg en annen gang.', 'J: Det hørtes ut som et svar med kjeller.', 'L: En annen gang, Jonas.'], 1],
  ['Han svarte aldri heller', ['L: Nei. Han hadde vel sine grunner. Det hadde vi alle tre.'], 1],
  ['Jeg tør ikke', ['L: Nei. Ikke jeg heller, egentlig.'], 2]]);
talk('l-moped', 'L', { b: [30, 89] }, ['L: Tre personer på én moped. Hvem sin idé var det?'], [
  ['Din', ['L: Den var min. Og den var god helt til Den smale vei.'], 1],
  ['Bodil sa det var forbudt', ['L: Bodil sa at Vårherre ser alt, men at lensmannen er på ferie.', 'J: Det er i grunnen all teologi jeg kan.'], 2]]);
talk('l-skuffen', 'L', { b: [40, 100] }, ['L: Jeg skriver ikke låter lenger. Bare handlelister og korplaner.'], [
  ['Handlelistene dine rimer', ['L: «Melk og mel, og litt til en annen kveld.» … Du har snoket på kjøleskapet.'], 2],
  ['Hva skjedde med de gamle?', ['L: De ligger i en skuff. Den går ikke helt igjen.', 'J: Får jeg lese dem en dag?', 'L: En dag. Ikke i dag.'], 2],
  ['Da slutter jeg å synge', ['L: Det er utpressing.', 'J: Det er omsorg med dårlig tone.'], 1]]);
talk('l-krangel', 'L', { m: [5, 5] }, ['L: Jeg skulle sagt det den første dagen. Om Magnus.'], [
  ['Ja, det skulle du', ['L: Jeg vet. Jeg var redd du skulle snu på hælen.', 'J: Jeg har jo gjort det før.', 'L: Ja. Det var derfor.'], 2],
  ['Hvorfor gjorde du ikke det?', ['L: Fordi du vitset. Og da du vitset, var det nesten som før.', 'J: … Jeg er fortsatt litt sint.', 'L: Det er lov. Bare vær det her.'], 2],
  ['Jeg reiste. Det er verre', ['L: Ja. Men det gjør ikke mitt bedre.'], 2]]);
talk('l-stillhet', 'L', { m: [5, 5] }, ['L: Skal vi gå i stillhet, eller vil du krangle ferdig?'], [
  ['Krangle ferdig', ['L: Fint. Du begynner.', 'J: Du er … irriterende flink.', 'L: Det var en elendig fornærmelse. Vi øver.'], 2],
  ['Stillhet', ['L: Ok.', 'J: …', 'L: Du nynner.', 'J: Unnskyld.'], 1]]);
talk('l-trommene', 'L', { b: [20, 100], m: [6, 11] }, ['L: Magnus ringte. Han lurte på om det var greit å ta med trommene.'], [
  ['Hva sa du?', ['L: At det er sju år siden jeg har hatt hodepine, og at jeg gleder meg.'], 2],
  ['Kan han spille ennå?', ['L: Han sier han har øvd på skrivebordet. Det er et svært skrivebord.'], 1]]);
talk('l-dåpen', 'L', { b: [30, 100], m: [7, 11] }, ['L: Magnus satt i bilen lenge etter dåpen. Med varmeapparatet på fullt.'], [
  ['Var han kald?', ['L: Nei. Han ville bare ikke at noen skulle se at han smilte.'], 2],
  ['Skal vi be ham på middag?', ['L: Jeg har alt bedt ham. Han tok med kake. Tre stykker.'], 2]]);
talk('l-sauen', 'L', { b: [30, 100], m: [8, 12] }, ['L: Du dro ut alene i snøen for å finne én sau.'], [
  ['Noen måtte jo hente den', ['L: Ja. Noen må det.', 'J: Du snakker ikke om sauen nå.', 'L: Nei, Jonas. Det gjør jeg ikke.'], 3],
  ['Den så ut som meg', ['L: Du har bedre skjegg. Men ellers, ja.'], 2]]);
talk('l-juledag', 'L', { b: [70, 100], m: [6, 12] }, ['L: Vil du vite hva som var verst? De årene?'], [
  ['Ja', ['L: Ikke julaften. Da er det fullt av folk. Første juledag. Da låste jeg opp alene, og låste igjen alene.', 'J: Jeg visste ikke det.', 'L: Nei. Jeg sa det jo ikke til noen. Det var liksom hele problemet.'], 3],
  ['Bare hvis du vil', ['L: Stillheten etter siste salme. Når alle har gått, og du hører at bygningen puster.', 'J: Neste gang blir jeg igjen og hører på den sammen med deg.', 'L: … Det hadde vært fint.'], 3]]);
talk('l-hjelp', 'L', { b: [65, 100], m: [6, 12] }, ['L: Bodil sier at jeg er dårlig på å be om hjelp.'], [
  ['Prøv nå', ['L: … Kan du bære notestativene på tirsdag?', 'J: Ja.', 'L: Oi. Var det så lett?'], 3],
  ['Bodil sier halvparten', ['L: Den andre halvparten var at du er dårlig på å spørre om du kan hjelpe.', 'J: Kan jeg hjelpe?', 'L: Ja. Takk.'], 3]]);
talk('l-stille', 'L', { m: [10, 10] }, ['L: Du har ikke vitset på en hel time. Er det noe?'], [
  ['Bare sliten', ['L: Ok. Men du lyver som du parkerer. Man ser det på lang avstand.'], 0],
  ['Jeg sier det snart. Jeg lover', ['L: Da venter jeg. Det kan jeg.'], 1],
  ['En prest, en rabbiner og en måke …', ['L: Der er du. Nesten.'], 0]]);
talk('l-baggen', 'L', { m: [11, 11] }, ['L: Jeg gikk forbi baggen din i gangen. Den er ikke pakket ut.'], [
  ['Den er ikke pakket heller', ['L: Nei. Jeg så det også.', 'J: Så du kikket?', 'L: Jeg dirigerer. Jeg ser alt.'], 2],
  ['Hva vil du at jeg skal gjøre?', ['L: Jeg har sagt det én gang. Det tok sju år. Ikke be meg si det to ganger på samme uke.'], 2]]);
talk('l-oppvask', 'L', { m: [12, 12] }, ['L: Det er tredje gang du tar oppvasken uten å bli bedt.'], [
  ['Jeg bor her', ['L: Ja. Det gjør du. Si det en gang til.', 'J: Jeg bor her, Lyd.'], 3],
  ['Jeg gjemmer meg for korøvelsen', ['L: Den er på kjøkkenet i dag. Birger er på vei.'], 1]]);
talk('l-skiltet', 'L', { b: [60, 100], m: [12, 12] }, ['L: Du har skrevet navnet ditt på postkassa.', 'J: Med tusj. Den er vannfast.'], [
  ['Var det for tidlig?', ['L: Sju år for seint. Men pen skrift.'], 3],
  ['Jeg skrev ditt også', ['L: Med hjerte over i-en. Vi er over tretti, Jonas.', 'J: Skal jeg vaske det bort?', 'L: Du rører det ikke.'], 3]]);
talk('l-stjerner', 'L', { b: [25, 100], at: (c) => c.night && !c.inside && c.weather !== 'rain' }, ['L: Du pleide å finne på navn på stjernebildene.'], [
  ['Det der er Den lille vaffelen', ['L: Og den ved siden av?', 'J: Den store regningen.', 'L: Den kjenner jeg igjen.'], 2],
  ['De har vel egentlige navn', ['L: Ja. Men dine var lettere å huske.'], 1]]);
talk('l-snø', 'L', { at: (c) => c.weather === 'snow' && !c.inside }, ['L: Måker de fortauene i Oslo?'], [
  ['De har folk til det', ['L: Det har vi også. Hun står ved siden av deg.', 'J: Hvor er spaden?', 'L: Der jeg alltid har satt den. Bak døra.'], 1],
  ['Skal vi lage en snømann?', ['L: Vi har kirkeverger. De står like stille.'], 1]]);
talk('l-regn', 'L', { at: (c) => c.weather === 'rain' && !c.inside && !c.car }, ['L: Du har ikke paraply.'], [
  ['Har du?', ['L: Jeg har hette. Paraply er for folk som tror det gir seg.'], 1],
  ['Regn er gratis dåp', ['L: Bodil bruker den. Hver november.'], 1]]);
talk('l-bøtta', 'L', { at: (c) => c.room('church') }, ['L: Hører du dryppet? Taket lekker over tredje benk. Jeg vet nøyaktig når bøtta er full.'], [
  ['Når da?', ['L: Midt i prekenen. Hver gang. Bodil sier det er Den hellige timing.'], 1],
  ['Jeg kan tømme den', ['L: … Ja. Det kan du faktisk.', 'J: Du så ut som om jeg tilbød deg en nyre.'], 2]]);
talk('l-snakkmat', 'L', { b: [45, 100], at: (c) => c.car }, ['L: Du trommer på dashbordet når du er glad. Visste du det?'], [
  ['Er det irriterende?', ['L: Ja. Ikke slutt.'], 2],
  ['Du dirigerer i svingene', ['L: Det er veien som følger meg. Ikke omvendt.'], 1]]);

// ---------- Jonas begynner, spilleren er Lydia ----------
talk('j-unnskyld', 'J', { b: [0, 40], m: [0, 4] }, ['J: Jeg øvde på en unnskyldning på bussen.'], [
  ['La høre', ['J: Unnskyld.', 'L: Det var kort.', 'J: Den var mye lengre ved Dombås.'], 2],
  ['Ikke nå', ['J: Greit. Den holder seg. Den har holdt seg i sju år.'], 0],
  ['Med speil?', ['J: Med bussvindu. Sjåføren mente den var god, men lang.'], 1]]);
talk('j-nøkkel', 'J', { b: [0, 60], m: [0, 5], at: (c) => c.near('home', 45) || c.room('home') }, ['J: Nøkkelen min virket. Jeg trodde dere hadde byttet lås.'], [
  ['Vi har ikke råd til ny lås', ['J: Det er den hyggeligste dårlige økonomien jeg har hørt om.'], 1],
  ['Jeg byttet den aldri', ['J: … Takk, Lyd.', 'L: Lydia.', 'J: Lydia. Unnskyld. Gammel vane.'], 2]]);
talk('j-kjøring', 'J', { at: (c) => c.car }, ['J: Du kjører fortsatt som om svingene skylder deg penger.'], [
  ['De gjør det', ['J: Da håper jeg de betaler før neste kryss.'], 1],
  ['Er du redd?', ['J: Nei. Jeg har bare funnet tilbake til barnetroen.'], 1],
  ['Du kan jo gå', ['J: Jeg gikk i sju år. Det er bedre her.'], 2]]);
talk('j-koret', 'J', { b: [0, 90], m: [3, 12] }, ['J: Koret ditt. Jeg fikk gåsehud. Og jeg satt på en buss.'], [
  ['Det var trekken', ['J: Det var tenorene. Kan du ikke bare ta imot et kompliment?', 'L: Nei. Men si det en gang til i morgen.'], 2],
  ['Takk', ['J: Hvorfor fortalte du ikke om det?', 'L: Du spurte ikke. Og jeg ringte ikke. Vi var to om det.'], 2]]);
talk('j-søndag', 'J', { m: [1, 3] }, ['J: Jeg sa at jeg blir til søndag.'], [
  ['Hvilken søndag?', ['J: Jeg var med vilje litt uklar der.'], 1],
  ['Jeg hørte det', ['J: Du sa det som om du satte strek under det.', 'L: Med blyant. Jeg har viskelær.'], 1]]);
talk('j-oslo', 'J', { b: [15, 70], m: [1, 9] }, ['J: Bare spør om Oslo. Jeg ser at du har lyst.'], [
  ['Var det verdt det?', ['J: Noen tirsdager.', 'L: Og resten av uka?', 'J: Resten av uka øvde jeg på å si at det var verdt det.'], 2],
  ['Hvordan bodde du?', ['J: Ni kvadratmeter. Jeg kunne steke egg fra senga.', 'L: Det er jo nesten luksus.', 'J: Én gang stekte jeg puta.'], 1],
  ['Jeg har ikke lyst', ['J: Nei vel. Det regnet mye. Sånn, da er det sagt.'], 0]]);
talk('j-førsterad', 'J', { b: [20, 80] }, ['J: Vet du hvem som satt på første rad på den største konserten min?'], [
  ['Kongen?', ['J: Lydmannen. Med ryggen til.', 'L: Klappet han?', 'J: Han drepte en flue. Jeg bukket.'], 1],
  ['Moren din?', ['J: Hun trodde det var onsdag. Så nei. Men hun hadde kjøpt billett. To, faktisk.'], 2]]);
talk('j-låtene', 'J', { b: [40, 100] }, ['J: Jeg sang låtene dine der borte. Nesten hver kveld.'], [
  ['Sa du hvem som skrev dem?', ['J: Hver gang. «Denne er skrevet av Lydia i Nådevik.» Ingen spurte, men jeg sa det.', 'L: … Det visste jeg ikke.'], 3],
  ['Du skylder meg penger', ['J: Femti kroner og en halv pizza. Jeg har kvitteringen.'], 1],
  ['Du sang dem alltid for fort', ['J: Jeg hadde ingen som holdt igjen.'], 2]]);
talk('j-trommisen', 'J', { b: [15, 70], m: [1, 4] }, ['J: Hører du noe fra trommisen vår?'], [
  ['Han har det travelt', ['J: Han trommet på alt. Bordet, dashbordet, meg.', 'L: Ja. Han gjorde det.', 'J: Du sa det litt rart.', 'L: Pass på hvor du går, Jonas.'], 1],
  ['Spør Bodil', ['J: Hun sa «snart». Hun sier alltid halvparten.', 'L: Den halvparten var i hvert fall sann.'], 1]]);
talk('j-moped', 'J', { b: [30, 89] }, ['J: Jeg drømte om mopeden. Vi var tre på den, og du kjørte.'], [
  ['Jeg kjørte alltid', ['J: Du sa at du så best. Du hadde snø på brillene.', 'L: Lånte briller. De var til pynt.'], 2],
  ['Kom vi fram?', ['J: Nei. Men det var veldig hyggelig.'], 1]]);
talk('j-dusken', 'J', { m: [5, 5] }, ['J: Du visste det. Hele tiden visste du hvem han var.'], [
  ['Ja', ['J: Du kunne sagt nei. Eller «kanskje». Eller hostet litt.', 'L: Jeg er lei for det.', 'J: Jeg også. For det som kom først.'], 2],
  ['Jeg var redd du skulle dra', ['J: Jeg har jo et visst rykte.', 'L: Ja.', 'J: Jeg står her ennå. Legg merke til det.'], 2],
  ['Du var ikke her å spørre', ['J: Nei. … Den satt. Den fortjente jeg.'], 1]]);
talk('j-bak', 'J', { m: [5, 5] }, ['J: Skal jeg gå litt bak? Så du kan være sint i fred?'], [
  ['Ja', ['J: Er dette passe langt?', 'L: Litt til.', 'J: Jeg hører fortsatt at du er sint.'], 1],
  ['Nei. Gå her', ['J: Ok. Da er vi uvenner ved siden av hverandre. Det er framgang.'], 2]]);
talk('j-skuldra', 'J', { b: [20, 100], m: [6, 11] }, ['J: Magnus dyttet meg i skulderen i dag. Vennskapelig. Tror jeg.'], [
  ['Hvor hardt?', ['J: Som en skarptromme. Med følelser.'], 1],
  ['Han har savnet deg', ['J: Sa han det?', 'L: Han sa at du var et krapyl med fin stemme.', 'J: Det er jo nesten et brev.'], 2]]);
talk('j-smal', 'J', { b: [20, 100], m: [9, 12] }, ['J: Magnus påstår at han lot oss vinne på Den smale vei.'], [
  ['Det gjorde han ikke', ['J: Nei. Han gråt i hjelmen. Av fart, sa han.'], 1],
  ['La ham tro det', ['J: Du er snill. Jeg hadde laget t-skjorte.'], 2]]);
talk('j-middag', 'J', { b: [65, 100], m: [6, 12] }, ['J: Hvem spiste du julemiddag med? De årene?'], [
  ['De som ikke hadde noen', ['J: Hvor mange var det?', 'L: Først tre. I fjor var det trettien. Jeg tror jeg var den ene.', 'J: Trettito i år.'], 3],
  ['Bodil. Og en veldig stor fisk', ['J: Var det fint?', 'L: Det var en stol for mye. Hver gang. Jeg satte den fram likevel.'], 3]]);
talk('j-venner', 'J', { b: [70, 100], m: [6, 12] }, ['J: Hva tenkte du da bussen kjørte?'], [
  ['At du hadde glemt matpakken', ['J: Hadde jeg det?', 'L: Brunost og servelat. Jeg spiste den på vei hjem. Den var vond.', 'J: Det er det tristeste jeg har hørt.'], 3],
  ['At jeg skulle sagt noe', ['J: Jeg satt bakerst og tenkte det samme.', 'L: Vi er utrolig dumme.', 'J: Men samstemte.'], 3]]);
talk('j-valg', 'J', { m: [10, 10] }, ['J: Hvis noen ba deg velge mellom to ting … Nei. Glem det.'], [
  ['Hvilke to ting?', ['J: Brunost og syltetøy.', 'L: Jonas.', 'J: Begge deler. Svaret er begge deler. Skal vi gå?'], 0],
  ['Du er rar i dag', ['J: Bare i dag? Da er det jo framgang.', 'L: Si det når du er klar.'], 1]]);
talk('j-gangen', 'J', { m: [11, 11] }, ['J: Baggen står i gangen. Jeg tør ikke flytte den noen vei.'], [
  ['Jeg kan flytte den', ['J: Hvor da?', 'L: Opp på loftet. Bak julepynten.', 'J: … Spør meg etter konserten.'], 2],
  ['Du trenger ikke svare nå', ['J: Takk. Det er første gang noen har sagt det. Alle andre har en frist.'], 2]]);
talk('j-gitaren', 'J', { m: [12, 12] }, ['J: Seks strenger. Alle på plass. Vil du høre?'], [
  ['Spill', ['J: Den går i G. Den går bare i G. Den heter «Lydia i døra».', 'L: Den må ha tekst.', 'J: Jeg kjenner en som skriver.'], 3],
  ['Kan du den på orgel også?', ['J: Med to fingre og god tro.'], 1]]);
talk('j-sjuår', 'J', { b: [60, 100], m: [12, 12] }, ['J: Sju år og en sau, altså.'], [
  ['Jeg kommer til å si det hver jul', ['J: Hver jul?', 'L: Hver eneste.', 'J: Det høres ut som en plan med meg i.'], 3],
  ['Sauen var viktigst', ['J: Den ble bedt i bryllupet før meg.', 'L: Hvilket bryllup?', 'J: … Generelt. Et bryllup. Se, en måke!'], 3]]);
talk('j-stjerner', 'J', { b: [25, 100], at: (c) => c.night && !c.inside && c.weather !== 'rain' }, ['J: I Oslo har de fire stjerner. Den ene er et fly.'], [
  ['Her er det gratis', ['J: Ja. Og så er det du som står under.', 'L: Var det et kompliment til meg eller til himmelen?', 'J: Jeg satset bredt.'], 2],
  ['Hvilken er din?', ['J: Den som blinker og ikke helt vet hvor den skal.'], 1]]);
talk('j-snø', 'J', { at: (c) => c.weather === 'snow' && !c.inside }, ['J: Jeg hadde glemt lyden. Når det snør her, blir alt … lavt.'], [
  ['Det er derfor jeg liker den', ['J: Skal vi bare stå litt?', 'L: Ja. Litt.'], 2],
  ['Du har snø i skjegget', ['J: Det er modenhet.', 'L: Det er en hel bolle med modenhet.'], 1]]);
talk('j-regn', 'J', { at: (c) => c.weather === 'rain' && !c.inside && !c.car }, ['J: Jakka mi er vanntett. Sto det på lappen.'], [
  ['Er den det?', ['J: Den holder på vannet. Så ja, på sett og vis.'], 1],
  ['Kom under hetta mi', ['J: Det er plass til halvannen her inne.', 'L: Da får du være den halve.'], 2]]);
talk('j-orgel', 'J', { at: (c) => c.room('church') }, ['J: Orgelet har fortsatt den ene tangenten som henger.'], [
  ['Jeg har lært meg å gå rundt den', ['J: Det er sånn du gjør med folk også. Går rundt der det gjør vondt, og spiller videre.', 'L: … Når ble du klok?', 'J: Ved Dombås.'], 2],
  ['Den venter på deg', ['J: Alle tangentene mine henger litt, Lyd.'], 2]]);
talk('j-matpakke', 'J', { b: [10, 100], m: [1, 12] }, ['J: Jeg smurte matpakke til deg. Ikke spør hva som er på.'], [
  ['Hva er på?', ['J: Kjærlighet og leverpostei. Mest leverpostei.', 'L: Mest?', 'J: Vi hadde lite igjen av leverposteien, for å være ærlig.'], 2],
  ['Når?', ['J: I natt. Jeg sov dårlig. Hendene ville noe.', 'L: Takk, Jonas.'], 2]]);

// ---------- Når det ikke er mer å si: småprat etter samhold ----------
export const SMALL = {
  L: [
    ['Ja?', 'Hvis du sier det, så.', 'Mm.', 'Jeg har det fint. Takk som spør.'],
    ['Du har fått grå hår. Ett. Det kler deg.', 'Gå. Snakk. Du klarer begge deler.', 'Er du sulten? Du blir stille når du er sulten.', 'Du nynner i moll i dag.'],
    ['Er dette planen, eller går vi bare?', 'Du skylder meg en kaffe fra den gangen.', 'Jeg har skrevet deg opp på dugnadslista. Tre ganger.', 'Vi er et rart lag. Men et lag.'],
    ['Fint at du er her.', 'Jeg skulle fortelle deg noe, men nå vil jeg bare gå litt.', 'Du er kald på hendene. Alltid.', 'Byen er finere når jeg ikke går alene.'],
    ['Hei, du.', 'Sju år. Og nå blir jeg ikke kvitt deg.', 'Jeg tenkte en låt i dag. En hel en.', 'Bli til søndag. Og alle de andre dagene.'],
  ],
  J: [
    ['Jeg er her. Bare så du vet det.', 'Fint vær. Hvis man liker vær.', 'Jeg sier ingenting. Se? Ingenting.', 'Skal jeg bære noe?'],
    ['Er det nye sko? De ser ut som sko med meninger.', 'Jeg har glemt halvparten av gatenavnene. Heldigvis er de bibelske.', 'Du går fortere enn jeg husker.', 'Spør meg om noe lett. Hovedsteder, for eksempel.'],
    ['Jeg fulgte deg. Hvor er vi?', 'Vil du ha halve vaffelen min? Den er litt lommevarm.', 'Bodil blunket til meg i dag. Hva betyr det?', 'Du og jeg mot måkene, Lyd.'],
    ['Jeg sover bedre her. Det er fjorden. Tror jeg.', 'Du smilte nå. Jeg så det. Det er bokført.', 'Jeg har ikke tenkt på Oslo i hele dag.', 'Si fra hvis jeg skal slutte å se sånn på deg.'],
    ['Hei, Lyd.', 'Jeg skal ingen steder. Jeg liker å si det høyt.', 'Vet du hva? Alt er på plass. Til og med gitaren.', 'Jeg har spart en vits til deg. Den er dårlig. Vil du ha den ved middagen?'],
  ],
};

// Velger samtalen som passer best akkurat nå. Situasjonen går foran historien, og historien foran resten.
export const fits = (t, c) => t.by === c.by && c.bond >= t.b[0] && c.bond <= t.b[1] && c.m >= t.m[0] && c.m <= t.m[1] && (c.m !== 5 || t.m[0] === 5 || !!t.at) && (!t.at || t.at(c));
export function findTalk(c, said) {
  let best = null, w = -1; for (const t of T) { if (said[t.id] || !fits(t, c)) continue; const s = (t.m[0] === t.m[1] ? 4 : t.at ? 3 : 1.5 - (t.m[1] - t.m[0]) / 24) + Math.random(); if (s > w) { w = s; best = t; } } return best;
}
