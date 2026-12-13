# TODO: ručna provjera naziva i twins grupa

Generirano skriptom `scripts/build-data.mjs` — ne uređuj ručno, nego ispravi
`scripts/data/names-hr.mjs` / `scripts/data/twins.mjs` i ponovno pokreni skriptu.

## 1. Nazivi u kojima nisam siguran

| Kod | Trenutni naziv | Dvojba |
|---|---|---|
| cv | Zelenortska Republika | Zelenortska Republika vs. Zelenortski Otoci vs. Cabo Verde |
| sz | Esvatini | Esvatini vs. Svazi (država je promijenila naziv 2018.) |
| st | Sveti Toma i Princip | Sveti Toma i Princip vs. Sveti Toma i Prinsipe |
| kn | Sveti Kristofor i Nevis | Sveti Kristofor i Nevis vs. Sveti Kits i Nevis |
| vc | Sveti Vincent i Grenadini | Sveti Vincent i Grenadini (Vincent/Vinko) |
| lc | Sveta Lucija | Sveta Lucija |
| tl | Istočni Timor | Istočni Timor vs. Timor-Leste |
| mm | Mijanmar | Mijanmar vs. Mjanmar |
| md | Moldavija | Moldavija vs. Moldova |
| km | Komori | Komori vs. Komorski Otoci |
| bh | Bahrein | Bahrein vs. Bahrain |
| kg | Kirgistan | Kirgistan vs. Kirgizija |
| sb | Salomonovi Otoci | Salomonovi Otoci vs. Solomonski Otoci |
| mh | Maršalovi Otoci | Maršalovi Otoci vs. Marshallovi Otoci |
| cd | Demokratska Republika Kongo | Demokratska Republika Kongo — dug naziv; kratica DR Kongo? |
| cg | Kongo | Kongo (Republika Kongo) — razlikovanje od DR Konga |
| kp | Sjeverna Koreja | Sjeverna Koreja vs. DNR Koreja |
| kr | Južna Koreja | Južna Koreja vs. Republika Koreja |
| sv | Salvador | Salvador vs. El Salvador |
| tn | Tunis | Tunis (država) vs. Tunizija |
| gw | Gvineja Bisau | Gvineja Bisau vs. Gvineja Bissau |
| bs | Bahami | Bahami vs. Bahamski Otoci |
| ci | Obala Bjelokosti | Obala Bjelokosti vs. Côte d'Ivoire |
| ps | Palestina | Palestina vs. Država Palestina |
| va | Vatikan | Vatikan vs. Sveta Stolica |
| fm | Mikronezija | Mikronezija vs. Savezne Države Mikronezije |
| sr | Surinam | Surinam vs. Surinam(e) |
| sl | Sijera Leone | Sijera Leone vs. Sierra Leone |
| dj | Džibuti | Džibuti |
| mu | Mauricijus | Mauricijus |

## 2. Razlike prema prijevodu iz mledoze/countries (`translations.hrv`)

Izvor nije autoritativan, ali razlika je signal za provjeru.

| Kod | Moj naziv | mledoze (common) | mledoze (official) |
|---|---|---|---|
| cd | Demokratska Republika Kongo | Kongo, Demokratska Republika | Demokratska Republika Kongo |
| fj | Fidži | Fiđi | Republika Fidži |
| gq | Ekvatorska Gvineja | Ekvatorijalna Gvineja | Republika Ekvatorska Gvineja |
| kn | Sveti Kristofor i Nevis | Sveti Kristof i Nevis | Federacija Sv.Kristofora i Nevisa |
| md | Moldavija | Moldova | Moldavija |
| mr | Mauretanija | Mauritanija | Islamska Republika Mauritanija |
| sb | Salomonovi Otoci | Solomonski Otoci | Solomonski Otoci |
| tj | Tadžikistan | Tađikistan | Republika Tadžikistan |

## 3. Granični kandidati za twins (nisu uključeni)

- [ ] `us`–`lr`: SAD – Liberija (pruge, jedna zvijezda)
- [ ] `tr`–`tn`: Turska – Tunis (polumjesec i zvijezda na crvenom)
- [ ] `it`–`ie`: Italija – Irska (zeleno-bijela trobojnica)
- [ ] `nl`–`py`: Nizozemska – Paragvaj
- [ ] `my`–`us`: Malezija – SAD
- [ ] `ro`–`be`: Rumunjska – Belgija
- [ ] `pl`–`id`: Poljska – Indonezija (obrnute boje)

## 4. Ručne populacije

- Vatikan (`va`): 800 (procjena)
- Tajvan (`tw`): 23.400.000 (procjena)
