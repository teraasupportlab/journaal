JournAAl v3 – volledig automatische nieuwsronde
=================================================

1. Pak de ZIP uit en upload index.html, style.css en app.js naar de
   hoofdmap van de GitHub Pages-repository.
2. Open de https://...github.io/... pagina. De pagina start automatisch.
3. De standaardweergave start gedempt, met Nederlandse ondertiteling als
   YouTube die beschikbaar heeft. De kijker hoeft niet in te loggen.
4. Met ?geluid=aan achter de pagina-URL probeert de speler met geluid
   te starten. Een browserbeleid kan dit blokkeren; dan probeert de
   speler automatisch gedempt verder te gaan. Configureer eventueel
   toestemming voor autoplay in een beheerde kioskomgeving.
   De optionele knop Geluid aan is niet nodig voor de automatische lus.

RONDE
- Drie recente reguliere video's van het officiële NOS-kanaal (nieuwsfragmenten).
- De speler probeert eerst de reguliere video's (zonder Shorts), daarna alle
  uploads en ten slotte de kanaalfeed. Als de eerste video niet insluitbaar is,
  probeert hij andere afspeellijstposities en kandidaten. De reservebron
  is afhankelijk van de beschikbaarheid bij YouTube.
- Eén recente upload van NOS Journaal in Makkelijke Taal.
- Na het daadwerkelijke einde van de video volgt de volgende.
- Na afloop worden de actuele uploads-afspeellijsten opnieuw opgevraagd.
- Er wordt geprobeerd trailers, live-uitzendingen en extra formats via
  titelgegevens uit te sluiten. Deze titelcontrole is een heuristiek:
  niet ieder NOS-item is een nieuwsfragment en niet iedere upload in
  Makkelijke Taal is gegarandeerd een volledige uitzending.
- Bij een niet-insluitbare video wordt de volgende recente upload gekozen.
- Als een bron faalt, schakelt het systeem over of probeert later opnieuw.
- Er is geen vaste link naar een oude uitzending of API-sleutel.

BELANGRIJK
Het eerste onderdeel is geen volledig regulier NOS tv-journaal. NPO Start
staat insluiten niet toe. Deze pagina gebruikt uitsluitend officiële NOS
YouTube-kanalen, via de officiële insluitbare speler. De video's worden
niet gedownload of opnieuw gehost. YouTube bepaalt of video, reclame,
ondertiteling en insluiting beschikbaar zijn. Autoplay is afhankelijk
van de browser en het netwerk. Als zelfs gedempt autoplay niet is toegestaan,
kan geen gewone webpagina dit afdwingen. De app probeert wel automatisch
verder te komen. Een schoolnetwerk kan YouTube blokkeren.
Controleer voor gebruik op openbare schoolbeeldschermen de benodigde
gebruiksrechten en het schoolbeleid.

Technische controle: de JavaScript-syntaxis en gesimuleerde afspeelcyclus
zijn lokaal gesimuleerd; daadwerkelijk afspelen via YouTube op de gepubliceerde
GitHub Pages-pagina moet nog worden gecontroleerd.
