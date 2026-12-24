// Where things are in India and Tamil Nadu, and what they are called in headlines.
// id | name | other names in English headlines
export const STATES = `an|Andaman and Nicobar|Port Blair|Sri Vijaya Puram
ap|Andhra Pradesh|Andhra|Amaravati|Visakhapatnam|Vizag|Vijayawada|Tirupati
ar|Arunachal Pradesh|Arunachal|Itanagar
as|Assam|Guwahati
br|Bihar|Patna
ch|Chandigarh
ct|Chhattisgarh|Raipur|Bastar
dl|Delhi|New Delhi
ga|Goa|Panaji
gj|Gujarat|Ahmedabad|Surat|Vadodara|Gandhinagar
hr|Haryana|Gurugram|Gurgaon|Faridabad
hp|Himachal Pradesh|Himachal|Shimla
jk|Jammu and Kashmir|Kashmir|J&K|Srinagar|Jammu
jh|Jharkhand|Ranchi|Jamshedpur
ka|Karnataka|Bengaluru|Bangalore|Mysuru|Mangaluru
kl|Kerala|Kochi|Thiruvananthapuram|Kozhikode
ld|Lakshadweep
mp|Madhya Pradesh|Bhopal|Indore
mh|Maharashtra|Mumbai|Pune|Nagpur
mn|Manipur|Imphal
ml|Meghalaya|Shillong
mz|Mizoram|Aizawl
nl|Nagaland|Kohima
or|Odisha|Bhubaneswar|Cuttack
py|Puducherry|Pondicherry
pb|Punjab|Amritsar|Ludhiana
rj|Rajasthan|Jaipur|Jodhpur|Udaipur
sk|Sikkim|Gangtok
tn|Tamil Nadu|T.N.|Chennai|Coimbatore|Madurai|Tiruchi
tg|Telangana|Hyderabad
tr|Tripura|Agartala
up|Uttar Pradesh|U.P.|Lucknow|Noida|Varanasi|Ayodhya|Kanpur|Prayagraj
ut|Uttarakhand|Dehradun|Haridwar
wb|West Bengal|Kolkata|Bengal|Darjeeling`.split('\n').map(l => { const [id, name, ...also] = l.split('|'); return { id, name, also }; });

// name | Tamil name | lat | lon | other English names | Tamil word stems (Tamil words change their endings)
export const DISTRICTS = `Ariyalur|அரியலூர்|11.14|79.08||அரியலூ
Chengalpattu|செங்கல்பட்டு|12.69|79.98|Tambaram,Mamallapuram|செங்கல்பட்,தாம்பர,மாமல்லபுர
Chennai|சென்னை|13.08|80.27||சென்னை
Coimbatore|கோயம்புத்தூர்|11.02|76.96|Pollachi|கோவை,கோயம்புத்தூ,பொள்ளாச்சி
Cuddalore|கடலூர்|11.75|79.77|Chidambaram,Neyveli|கடலூ,சிதம்பர,நெய்வேலி
Dharmapuri|தர்மபுரி|12.13|78.16|Hogenakkal|தர்மபுரி,தருமபுரி,ஒகேனக்க
Dindigul|திண்டுக்கல்|10.37|77.98|Palani,Kodaikanal|திண்டுக்க,பழனி,கொடைக்கான
Erode|ஈரோடு|11.34|77.72|Sathyamangalam|ஈரோட,சத்தியமங்கல
Kallakurichi|கள்ளக்குறிச்சி|11.74|78.96||கள்ளக்குறிச்சி
Kancheepuram|காஞ்சிபுரம்|12.83|79.70|Kanchipuram,Sriperumbudur,Parandur|காஞ்சிபுர,ஸ்ரீபெரும்புதூ,பரந்தூ
Kanniyakumari|கன்னியாகுமரி|8.18|77.43|Kanyakumari,Nagercoil|கன்னியாகுமரி,குமரி,நாகர்கோவி
Karur|கரூர்|10.96|78.08||கரூ
Krishnagiri|கிருஷ்ணகிரி|12.52|78.21|Hosur|கிருஷ்ணகிரி,ஓசூ
Madurai|மதுரை|9.93|78.12||மதுரை,திருப்பரங்குன்ற
Mayiladuthurai|மயிலாடுதுறை|11.10|79.65||மயிலாடுதுறை
Nagapattinam|நாகப்பட்டினம்|10.77|79.84|Velankanni|நாகப்பட்டின,நாகை,வேளாங்கண்ணி
Namakkal|நாமக்கல்|11.22|78.17|Tiruchengode|நாமக்க
Nilgiris|நீலகிரி|11.41|76.70|Ooty,Udhagamandalam,Coonoor,Gudalur|நீலகிரி,ஊட்டி,குன்னூ
Perambalur|பெரம்பலூர்|11.23|78.88||பெரம்பலூ
Pudukkottai|புதுக்கோட்டை|10.38|78.82||புதுக்கோட்டை
Ramanathapuram|ராமநாதபுரம்|9.37|78.83|Rameswaram|ராமநாதபுர,ராமேஸ்வர,ராமேசுவர
Ranipet|ராணிப்பேட்டை|12.93|79.33|Arakkonam|ராணிப்பேட்டை,அரக்கோண
Salem|சேலம்|11.66|78.15|Yercaud,Mettur|சேலம்,சேலத்,மேட்டூ
Sivaganga|சிவகங்கை|9.85|78.48|Karaikudi,Keeladi,Keezhadi|சிவகங்கை,காரைக்குடி,கீழடி
Tenkasi|தென்காசி|8.96|77.31|Courtallam|தென்காசி,குற்றால
Thanjavur|தஞ்சாவூர்|10.79|79.14|Kumbakonam|தஞ்சாவூ,தஞ்சை,கும்பகோண
Theni|தேனி|10.01|77.48|Bodi|தேனி
Thoothukudi|தூத்துக்குடி|8.76|78.13|Tuticorin,Tiruchendur|தூத்துக்குடி,திருச்செந்தூ
Tiruchirappalli|திருச்சிராப்பள்ளி|10.79|78.70|Tiruchi,Trichy,Tiruchy,Srirangam|திருச்சி,ஸ்ரீரங்க
Tirunelveli|திருநெல்வேலி|8.73|77.70|Nellai|திருநெல்வேலி,நெல்லை
Tirupathur|திருப்பத்தூர்|12.49|78.57|Vaniyambadi,Ambur|திருப்பத்தூ,வாணியம்பாடி,ஆம்பூ
Tiruppur|திருப்பூர்|11.11|77.34|Tirupur,Avinashi|திருப்பூ
Tiruvallur|திருவள்ளூர்|13.14|79.91|Thiruvallur,Avadi,Tiruttani|திருவள்ளூ,ஆவடி,திருத்தணி
Tiruvannamalai|திருவண்ணாமலை|12.23|79.07|Thiruvannamalai|திருவண்ணாமலை
Tiruvarur|திருவாரூர்|10.77|79.64|Thiruvarur,Mannargudi|திருவாரூ,மன்னார்குடி
Vellore|வேலூர்|12.92|79.13||வேலூ
Viluppuram|விழுப்புரம்|11.94|79.49|Villupuram|விழுப்புர
Virudhunagar|விருதுநகர்|9.58|77.96|Sivakasi,Rajapalayam|விருதுநக,சிவகாசி,ராஜபாளைய`.split('\n').map(l => {
  const [name, ta, lat, lon, also, stems] = l.split('|');
  return { id: name.toLowerCase(), name, ta, lat: +lat, lon: +lon, also: also ? also.split(',') : [], stems: stems.split(',') };
});

const esc = s => s.replace(/[.]/g, '\\.');
const compile = list => list.map(a => [a.id, new RegExp(`(?<![\\p{L}\\p{M}\\d])(?:(?:${[a.name, ...a.also].map(esc).join('|')})(?![\\p{L}\\d])${a.stems ? '|' + a.stems.join('|') : ''})`, 'u')]);
const S = compile(STATES), D = compile(DISTRICTS);
export const statesIn = t => S.filter(([, re]) => re.test(t)).map(([id]) => id);
export const districtsIn = t => D.filter(([, re]) => re.test(t)).map(([id]) => id);

export const TAMIL = {
  ai: /செயற்கை நுண்ணறிவு|(?<![\p{L}\p{M}])ஏ\.?ஐ(?![\p{L}\p{M}])|சாட்ஜிபிடி/u,
  auto: /எலெக்ட்ரிக் (கார்|பைக்|ஸ்கூட்டர்)|மின்சார வாகன|எஸ்யூவி|புதிய (கார்|பைக்)|ராயல் என்ஃபீல்டு/,
  space: /இஸ்ரோ|செயற்கைக்கோ|விண்வெளி|விஞ்ஞானி|நாசா/,
  careers: /வேலைவாய்ப்பு|பொறியியல் (கல்லூரி|மாணவ|கலந்தாய்வு)|அண்ணா பல்கலை|டிஎன்பிஎஸ்சி|காலிப்பணியிட/,
  sports: /கிரிக்கெட்|விளையாட்டு|டி20|ஒருநாள் போட்டி|டெஸ்ட் (போட்டி|தொடர்)|சிஎஸ்கே|ஐபிஎல்|தோனி|செஸ் |கோப்பை|கால்பந்து|கபடி|ஜல்லிக்கட்டு|சாம்பியன்/,
  music: /பாடல்|இசை(?!வு)|பாடகர்|பாடகி|அனிருத்|இளையராஜா|ரஹ்மான்|கச்சேரி/,
  movies: /திரைப்பட|திரை |சினிமா|நடிகர்|நடிகை|இயக்குநர்|இயக்குனர்|ஓடிடி|டிரெய்லர்|டிரைலர்|பாக்ஸ் ஆபிஸ்|வசூல் செய்த|ஷூட்டிங்/,
  tech: /தொழில்நுட்ப|ஐபோன்|ஸ்மார்ட்போன்|சைபர்|மென்பொரு/,
  law: /நீதிமன்ற|நீதிபதி|ஐகோர்ட்|ஹைகோர்ட்|கோர்ட்|வழக்கு|தீர்ப்பு|ஜாமீன்|சட்ட(ம்|த்|ப்)/
};
export const subjectTamil = t => Object.keys(TAMIL).find(k => TAMIL[k].test(t)) ?? null;
