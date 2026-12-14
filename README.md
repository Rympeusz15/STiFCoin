# STiFCoin • 0.1

Lokalny symulator skarbca i bloków. Na starcie skarbiec zawiera 100 000,00000 STIF. Możesz rozdzielać jednostki, oglądać podpisy i eksportować historię. Program nie wysyła pieniędzy, nie łączy się z giełdą ani z publiczną siecią. STIF to roboczy symbol.

## Pierwsze uruchomienie

1. Rozpakuj całe archiwum. Zainstaluj [Node.js 24 LTS](https://nodejs.org/) lub nowszą wersję LTS. Projekt nie wymaga instalacji pakietów npm.
2. W Windows kliknij dwukrotnie **START.bat**. Na innych systemach otwórz terminal w katalogu z plikiem package.json i wykonaj `node server.js`.
3. Skopiuj cały adres wyświetlony w terminalu, razem z częścią po znaku #. Wklej go w przeglądarce na tym samym komputerze. Zachowaj link dla siebie. Po ponownym uruchomieniu będzie inny.
4. Wpisz odbiorcę Ola_01 i kwotę 0,00001. Kliknij **Dodaj do kolejki**. Dostępne środki spadną do 99 999,99999 STIF. W ciągu około minuty pojawi się saldo odbiorcy.
5. Zatrzymaj serwer przez Ctrl+C. Po ponownym uruchomieniu salda i kolejka zostaną odtworzone. Uruchamiaj tylko jedną instancję w danym folderze.

Nie otwieraj index.html bezpośrednio. Panel korzysta z lokalnego serwera. GitHub Pages nie uruchamia tego serwera.

## Wypłata zbiorcza

Rozwiń „Dodaj kolejnych odbiorców”. Pola pojedynczego przelewu możesz zostawić puste. Przykład listy

```text
Ola_01 25,50
Jan_02 10
Tomek-03 0.00001
```

Identyfikator ma od 2 do 32 znaków. Zacznij od litery alfabetu łacińskiego lub cyfry. Dozwolone są także myślnik i podkreślenie. Wielkość liter ma znaczenie. Nazwy wskazują lokalne konta bez kluczy użytkowników. Powtórzenie odbiorcy oznacza kolejną wypłatę. Błąd jednej pozycji odrzuca całą nową listę. Limit kolejki wynosi 1000 przelewów.

## Współpraca na GitHubie

Utwórz puste repozytorium i wgraj zawartość rozpakowanego folderu przed pierwszym uruchomieniem. W katalogu głównym powinny być widoczne m.in. README.md, server.js, genesis.json oraz package.json. Sprawdź obecność .gitignore i .github/workflows/test.yml. Jeśli przeglądarka pominie ukryte pliki, dodaj je osobno przez Create new file, zachowując ścieżki.

Każdy współpracownik pracuje na swojej gałęzi i zgłasza pull request. Uruchom `node --test` przed wysłaniem zmian. Dołączona konfiguracja GitHub Actions wykonuje testy po wysłaniu zmian i przy pull requestach, jeśli Actions są włączone.

GitHub współdzieli kod. Każda kopia uruchomiona przez inną osobę ma osobny skarbiec, klucze i historię. Nie wysyłaj folderu data, prywatnego linku ani rzeczywistych kluczy. Przy ręcznym przesyłaniu nie polegaj na .gitignore.

## Model działania i ograniczenia

- genesis.json ustala 10 000 000 000 jednostek bazowych. Dokładność pięciu miejsc jest również zapisana w logice i interfejsie. Nie zmieniaj konfiguracji dla istniejącej historii.
- Co 60 sekund pracy serwera powstaje blok, również pusty. Uśpienie lub zatrzymanie komputera wstrzymuje proces. Serwer nie uzupełnia pominiętych bloków.
- ledger.js wiąże bloki przez SHA-256 i sprawdza podpisy Ed25519. Cztery lokalne klucze mają przykładowe wagi 40, 30, 20, 10. Wymagane jest ponad 2/3 wagi. Jeden proces podpisuje wszystkimi kluczami. Nie ma rzeczywistego stakingu, niezależnych węzłów ani rozproszonego konsensusu.
- Bez prowizji, nagród i dalszej emisji w tej wersji. Ostateczne zasady ekonomiczne pozostają do ustalenia.
- data/local.json przechowuje całą historię oraz klucze demonstracyjne w postaci jawnej. Osoba z dostępem do pliku może przepisać historię. Zapis całej historii przy każdej zmianie jest przeznaczony do krótkich demonstracji. Eksport JSON pomija klucze i oczekujące przelewy. Nie jest kopią do odtworzenia serwera.
- Nie wystawiaj portu 8787 do internetu. Nie używaj prawdziwych danych finansowych. Aby zacząć od nowa, zatrzymaj program i rozpakuj czysty ZIP do innego katalogu.

## Kolejne prace

1. Uzgodnić podaż maksymalną, podział skarbca, opłaty i nagrody.
2. Zaprojektować osobny łańcuch Cosmos SDK / CometBFT z niezależnymi walidatorami i rzeczywistym stakingiem. Obecny prototyp działa w Node.js bez Cosmos SDK.
3. Dodać portfele użytkowników, podpisy przelewów, ochronę przed powtórzeniem transakcji i wielopodpis skarbca.
4. Przed publicznym uruchomieniem sprawdzić zachowanie przy awariach, wykonać audyt i zatwierdzić osobny stan początkowy. Lokalne salda nie przechodzą automatycznie do sieci.
