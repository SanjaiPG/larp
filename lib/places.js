// ISO code | ISO numeric (matches the map file) | name | lat | lon
export const PLACES = `US|840|United States|39.5|-98.5
CA|124|Canada|56|-106
MX|484|Mexico|23.8|-102.5
GT|320|Guatemala|15.6|-90.3
CU|192|Cuba|21.6|-79
CO|170|Colombia|4|-73
VE|862|Venezuela|7|-66
EC|218|Ecuador|-1.4|-78.4
PE|604|Peru|-9.5|-75
BO|068|Bolivia|-16.7|-64.7
BR|076|Brazil|-10|-52
CL|152|Chile|-33.5|-70.8
AR|032|Argentina|-35|-65
GB|826|United Kingdom|53|-1.6
IE|372|Ireland|53.2|-8
FR|250|France|46.6|2.4
ES|724|Spain|40.2|-3.6
PT|620|Portugal|39.6|-8
DE|276|Germany|51|10.2
NL|528|Netherlands|52.2|5.5
IT|380|Italy|42.8|12.6
CH|756|Switzerland|46.8|8.2
AT|040|Austria|47.6|14.4
PL|616|Poland|52|19.3
CZ|203|Czechia|49.8|15.4
RO|642|Romania|45.9|25
GR|300|Greece|39.2|22
SE|752|Sweden|62|15
NO|578|Norway|62|9.5
FI|246|Finland|64|26.5
DK|208|Denmark|56|9.4
UA|804|Ukraine|49|31.5
RU|643|Russia|61|95
TR|792|Turkey|39|35
KZ|398|Kazakhstan|48|67
IL|376|Israel|31.4|35
SA|682|Saudi Arabia|24|45
AE|784|United Arab Emirates|24|54
IQ|368|Iraq|33|43.7
IR|364|Iran|32.5|54
EG|818|Egypt|26.6|30
MA|504|Morocco|31.8|-6.5
DZ|012|Algeria|28|2.6
NG|566|Nigeria|9.5|8
GH|288|Ghana|7.9|-1.2
KE|404|Kenya|0.4|37.9
ET|231|Ethiopia|8.6|39.6
TZ|834|Tanzania|-6.3|34.8
ZA|710|South Africa|-29|24.5
PK|586|Pakistan|30|69.4
IN|356|India|22|79
BD|050|Bangladesh|24|90.2
LK|144|Sri Lanka|7.6|80.7
NP|524|Nepal|28.2|84
TH|764|Thailand|15.5|101
VN|704|Vietnam|16|107.8
MY|458|Malaysia|4|102.2
ID|360|Indonesia|-2|114
PH|608|Philippines|13|122
TW|158|Taiwan|23.7|121
JP|392|Japan|36.5|138.2
KR|410|South Korea|36.4|127.9
CN|156|China|35|103
MN|496|Mongolia|46.8|103
AU|036|Australia|-25|134
NZ|554|New Zealand|-42|173
SG|702|Singapore|1.35|103.8
BE|056|Belgium|50.6|4.7
HU|348|Hungary|47.1|19.4
RS|688|Serbia|44|20.8
BG|100|Bulgaria|42.7|25.3
HR|191|Croatia|45.4|16.2
SK|703|Slovakia|48.7|19.6
LT|440|Lithuania|55.3|23.9
EE|233|Estonia|58.7|25.8
UY|858|Uruguay|-32.8|-56
DO|214|Dominican Republic|18.9|-70.5
KW|414|Kuwait|29.3|47.6`.split('\n').map(l => {
  const [code, num, name, lat, lon] = l.split('|');
  return { code, num, name, lat: +lat, lon: +lon };
});
