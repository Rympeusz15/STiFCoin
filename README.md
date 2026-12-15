# Biblioteka szkolna

Lokalny system biblioteczny. Rejestruje uczniów i książki, obsługuje wypożyczenia i zwroty po kodach kreskowych oraz zapisuje operacje w podpisanych blokach. Aplikacja nie obsługuje już sald ani nowych przelewów.

## Uruchomienie

1. Zainstaluj Node.js 22 lub nowszy.
2. W Windows uruchom `START.bat`. W innym systemie wykonaj `node server.js` w katalogu projektu.
3. Otwórz prywatny adres wyświetlony w terminalu. Panel działa tylko lokalnie i nie powinien być udostępniany do internetu.

## Kody i obieg książek

- `U-0008748` — uczeń.
- `STIF-0002759` — książka.

Kod ucznia ma format `U-` i siedem cyfr, a kod książki `STIF-` i siedem cyfr. Gdy skaner wpisze pełny kod, strona rozpozna go od razu, doda wpis do kolejki i przejdzie do nowej linii — skaner nie musi wysyłać Enter. W obiegu wybierz wypożyczenie albo zwrot i zeskanuj kody ucznia oraz książki w dowolnej kolejności. Po drugim skanie operacja trafia automatycznie do kolejki. Książki nie można wydać ponownie przed zwrotem, a zwrot musi wykonać uczeń, któremu ją wydano.

Portfel biblioteki rozpoczyna z rezerwą 100 tokenów. Każdy zarejestrowany uczeń ma własne saldo początkowe 0. Za poprawny zwrot uczeń dostaje 1 token z portfela biblioteki. W zakładce Waluta uczniowie mogą przekazywać sobie całe tokeny; nadawca musi mieć wystarczające saldo. Zwrot i transfer nagrody są zapisywane razem w bloku; wpis transferu zawiera numer `T-...`, nadawcę, odbiorcę, kwotę, czas i numer zwrotu `R-...`. Gdy rezerwa się wyczerpie, zwrot nadal zostanie zarejestrowany, ale bez nagrody.

Aby dodać wiele uczniów i książek do tego samego bloku, użyj formularza listy i wpisz jeden kod w każdym wierszu. Cała lista jest sprawdzana i trafia do kolejki atomowo; limit kolejki wynosi 10 000 operacji.

Zwykły czytnik USB, który wpisuje skanowany kod jak klawiatura, działa bez dodatkowej konfiguracji. Można też wpisywać kody ręcznie. Stan biblioteki odtwarza się z historii bloków po restarcie. Eksport historii JSON jest przeznaczony do przeglądania, a nie do przywracania serwera.

## Historia i dane

Blok tworzy się natychmiast po zapisaniu operacji; pustych bloków nie ma. Lista z wieloma kodami tworzy jeden blok ze wszystkimi operacjami z tej listy. Łańcuch korzysta z SHA-256 i lokalnych podpisów Ed25519. Serwer sprawdza zapisaną historię co 3 sekundy i przed każdą nową operacją; przy wykryciu zmiany pokazuje błąd integralności i wstrzymuje zapisy. Dane, w tym demonstracyjne klucze podpisywania, przechowywane są w `data/local.json` w postaci jawnej. Nie udostępniaj tego pliku i nie dodawaj go do publicznego repozytorium. Istniejące bloki ze starszymi operacjami STIF pozostają w historii dla zachowania jej ciągłości; interfejs i serwer nie tworzą nowych przelewów.

Для разработки: `node --test`.
