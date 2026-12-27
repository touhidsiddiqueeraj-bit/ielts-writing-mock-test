/* Built-in IELTS Academic Reading tests:
   - 4 tests built from real, human-written Public Domain / CC BY 2.0 articles (api/_reading-real-bank.js)
   - 2 original Cambridge-style tests kept below for extra practice
   Administrators can edit, duplicate, remove, or import additional tests as JSON in /admin. */
import { REAL_READING_TESTS } from './_reading-real-bank.js';

const ORIGINAL_TESTS = [
  {
    id: 'cam-academic-1',
    title: 'Academic Reading — Practice Test 1',
    source: 'Cambridge-style Academic (3 passages · 40 questions)',
    passages: [
      {
        part: 1,
        label: 'Passage 1',
        title: 'The Forgotten Architecture of Stepwells',
        subtitle: 'Subterranean water monuments of western India',
        paragraphs: [
          {
            label: '',
            text: 'Across the arid plains of Gujarat and Rajasthan in western India stand hundreds of extraordinary subterranean structures known as stepwells, or baolis. Built primarily between the ninth and nineteenth centuries, these inverted temples descend several storeys beneath ground level through a rhythmic sequence of stone staircases, pillared galleries, and shaded landings. At their deepest point lies a permanent reservoir fed by the natural water table. For over a millennium, stepwells served as an indispensable solution to a harsh climatic reality: the region receives almost all of its annual rainfall during a brief monsoon season, leaving the rest of the year intensely dry.'
          },
          {
            label: '',
            text: 'Unlike conventional wells, which rely on a single rope and bucket drawn from above, a stepwell allowed hundreds of people to walk directly down to the water’s edge regardless of how dramatically the water level fluctuated. During the monsoon, the lower chambers disappeared entirely beneath the rising pool. As the dry months wore on and the water receded, villagers simply descended further flights of steps to reach it. Engineers constructed the surrounding walls from interlocking blocks of sandstone and limestone, angled subtly inward to resist the lateral pressure of shifting soil and seasonal groundwater.'
          },
          {
            label: '',
            text: 'Although practicality dictated their origin, stepwells rapidly evolved into vibrant centres of civic and spiritual life. The temperature inside the deepest levels typically remained five to six degrees Celsius cooler than the scorching surface air, making the shaded colonnades a natural gathering place during midday heat. Travelling merchants rested in the upper pavilions along major caravan routes, while local women exchanged news as they collected water each morning. Many stepwells were commissioned by wealthy queens and female patrons rather than kings—a notable exception in the architectural record of medieval South Asia. Inscriptions carved near the entrances frequently record the names of these benefactors alongside prayers for enduring prosperity.'
          },
          {
            label: '',
            text: 'The most celebrated example, Rani ki Vav in Patan, exemplifies the artistic ambition invested in these civic works. Completed in the late eleventh century, the monument descends seven storeys and originally contained more than fifteen hundred carved sculptures arranged in horizontal bands along its walls. Rather than leaving the masonry plain, artisans treated the damp stone surfaces like vertical tapestries, depicting mythological figures, dancers, and geometric lotus motifs. Ironically, this masterpiece survived largely because a nearby river flooded and buried it beneath thick silt for nearly seven centuries, protecting the delicate carvings from both erosion and deliberate destruction until archaeologists excavated it in the late twentieth century.'
          },
          {
            label: '',
            text: 'The decline of stepwells began in earnest during the British colonial period. Colonial administrators viewed the open pools with suspicion, arguing that stagnant water encouraged waterborne diseases and the breeding of mosquitoes. New municipal water systems, accompanied by iron pumps and buried pipes, promised cleaner and more convenient supply directly to homes. Consequently, maintenance ceased. Over subsequent decades, neglected stepwells filled with household refuse, crumbled under encroaching urban development, or dried up entirely after deep mechanical boreholes lowered regional aquifers far below the historic depth of the stones.'
          },
          {
            label: '',
            text: 'In recent decades, however, attitudes have shifted markedly. Facing severe groundwater depletion and unpredictable monsoons caused by climate change, architects and hydrologists are re-examining traditional water-harvesting systems with renewed respect. Several historic stepwells have been cleared of debris, structurally stabilised, and reconnected to local drainage channels so they can once again capture monsoon runoff and slowly recharge underground aquifers. While modern piped supply remains essential for dense cities, conservationists argue that revitalised stepwells offer a dual benefit: practical resilience against drought and the preservation of irreplaceable cultural heritage.'
          }
        ],
        groups: [
          {
            id: 'c1-p1-g1',
            type: 'tfng',
            range: '1–6',
            title: 'Questions 1–6',
            instructions: 'Do the following statements agree with the information given in Reading Passage 1?\n\nIn boxes 1–6, select:\nTRUE — if the statement agrees with the information\nFALSE — if the statement contradicts the information\nNOT GIVEN — if there is no information on this',
            items: [
              {
                num: 1,
                text: 'Western India receives most of its rainfall during a short monsoon period.',
                answer: 'TRUE'
              },
              {
                num: 2,
                text: 'The water level inside a stepwell remained constant throughout the entire year.',
                answer: 'FALSE'
              },
              {
                num: 3,
                text: 'Stepwells were cooled by mechanical ventilation channels cut into the surrounding rock.',
                answer: 'NOT GIVEN'
              },
              {
                num: 4,
                text: 'In medieval South Asia, it was unusual for women to commission major architectural monuments.',
                answer: 'TRUE'
              },
              {
                num: 5,
                text: 'Rani ki Vav was intentionally filled with earth by local residents to shield it from invaders.',
                answer: 'FALSE'
              },
              {
                num: 6,
                text: 'Conservationists believe stepwells can completely replace piped water supplies in modern cities.',
                answer: 'FALSE'
              }
            ]
          },
          {
            id: 'c1-p1-g2',
            type: 'gap_fill',
            range: '7–13',
            title: 'Questions 7–13',
            instructions: 'Complete the notes below.\n\nChoose ONE WORD ONLY from the passage for each answer.',
            blocks: [
              {
                heading: 'Design and History of Stepwells',
                lines: [
                  '• Stepwells were built using interlocking blocks of {{7}} and limestone.',
                  '• Walls were tilted slightly inward to withstand soil pressure and seasonal {{8}}.',
                  '• Travelling {{9}} often paused to rest in the upper pavilions.',
                  '• Carvings on Rani ki Vav included mythological figures, dancers, and {{10}} patterns.',
                  '• Floods left the monument buried under deep {{11}} for nearly 700 years.',
                  '• Colonial officials feared stagnant pools spread diseases and attracted {{12}}.',
                  '• Deep mechanical {{13}} lowered aquifers, causing many stepwells to run dry.'
                ]
              }
            ],
            items: [
              { num: 7, answer: 'sandstone' },
              { num: 8, answer: 'groundwater' },
              { num: 9, answer: 'merchants' },
              { num: 10, answer: 'lotus' },
              { num: 11, answer: 'silt' },
              { num: 12, answer: 'mosquitoes' },
              { num: 13, answer: 'boreholes' }
            ]
          }
        ]
      },
      {
        part: 2,
        label: 'Passage 2',
        title: 'Urban Rewilding and the Return of Native Pollinators',
        subtitle: 'Can crowded cities become unexpected sanctuaries for wild bees and butterflies?',
        paragraphs: [
          {
            label: 'A',
            text: 'For much of the twentieth century, ecologists regarded cities as biological deserts—hostile expanses of asphalt, concrete, and manicured lawns incapable of sustaining complex wildlife. That assumption is now being overturned. Across Europe, North America, and Asia, long-term biodiversity surveys have revealed that certain urban districts harbour a surprisingly higher diversity of wild bees than surrounding stretches of intensively farmed countryside. The explanation lies largely in the unintended heterogeneity of cities: fragmented gardens, railway embankments, rooftop terraces, and neglected industrial lots create a dense mosaic of microhabitats free from the broad-spectrum pesticides routinely sprayed on monoculture crops.'
          },
          {
            label: 'B',
            text: 'To harness this potential deliberately, municipal planners are adopting a strategy known as urban rewilding. Instead of planting ornamental annuals bred purely for visual uniformity—many of which offer negligible nectar or pollen—parks departments are replacing closely mown turf with perennial meadows of native wildflowers. Dr Elena Morales, an urban ecologist in Madrid, observes that public acceptance often hinges on thoughtful visual framing. When city crews simply stop mowing without explanation, residents complain that parks look abandoned. Leaving crisp, freshly trimmed borders around wild patches and posting brief educational signs transforms the same vegetation from perceived neglect into intentional care.'
          },
          {
            label: 'C',
            text: 'Habitat connectivity matters just as much as patch quality. Pollinating insects vary widely in how far they can travel between nesting sites and floral resources. Large bumblebees may forage across more than a kilometre of built-up terrain, whereas tiny solitary bees sometimes remain within two hundred metres of the hollow stem or bare patch of earth where they hatched. Professor Hiroshi Tanaka’s research team in Tokyo found that isolated pocket parks failed to sustain stable populations over five years. By contrast, when narrow flowering strips linked those parks along bus routes, riverbanks, and utility corridors, insect abundance nearly doubled.'
          },
          {
            label: 'D',
            text: 'Yet wild pollinators face subtle hazards that traditional conservation metrics often overlook. Artificial light at night disrupts nocturnal insects such as moths, which research increasingly identifies as vital nighttime pollinators of urban flora. Under bright streetlamps, moths spend far less time visiting flowers and become disproportionately vulnerable to predators. Switching streetlights from harsh blue-white LEDs to warmer amber spectra, combined with motion-activated dimming along quiet footpaths, substantially reduces this ecological interference without compromising pedestrian safety.'
          },
          {
            label: 'E',
            text: 'Well-intentioned community initiatives can also introduce unintended competition. In London and Berlin, surging enthusiasm for rooftop beekeeping led to a dramatic rise in managed honeybee hives over a single decade. According to Dr Clara Jensen, a conservation biologist specialising in wild bee ecology, honeybees are extraordinarily efficient generalists capable of depleting nectar reserves across an entire neighbourhood. In flower-scarce urban summers, dense concentrations of domestic hives correlate with measurable declines in smaller solitary species that rely on specific native plants. Jensen emphasises that supporting pollinators means prioritising floral abundance and wild nesting habitat rather than simply adding more honeybee colonies.'
          },
          {
            label: 'F',
            text: 'Ultimately, urban rewilding delivers benefits extending well beyond insect conservation. Diverse flowering landscapes cool overheated streets through evapotranspiration, absorb sudden stormwater surges, and offer city dwellers measurable reductions in stress and fatigue. Sociologist Samuel Okafor notes that community-led meadow projects foster stronger neighbourhood ties, particularly in low-income districts that historically lacked high-quality green space. Far from competing with human comfort, inviting native ecosystems back into the urban fabric may represent one of the most affordable tools available for building resilient, liveable cities in a warming century.'
          }
        ],
        groups: [
          {
            id: 'c1-p2-g1',
            type: 'matching',
            range: '14–18',
            title: 'Questions 14–18',
            instructions: 'Reading Passage 2 has six paragraphs, A–F.\n\nWhich paragraph contains the following information?\n\nYou may use any letter more than once.',
            optionsLabel: 'Paragraphs',
            options: [
              { value: 'A', text: 'Paragraph A' },
              { value: 'B', text: 'Paragraph B' },
              { value: 'C', text: 'Paragraph C' },
              { value: 'D', text: 'Paragraph D' },
              { value: 'E', text: 'Paragraph E' },
              { value: 'F', text: 'Paragraph F' }
            ],
            items: [
              { num: 14, text: 'A comparison between the foraging distances of different bee species', answer: 'C' },
              { num: 15, text: 'How changes in street lighting can help protect night-flying insects', answer: 'D' },
              { num: 16, text: 'Reasons why cities sometimes contain more bee species than farmland', answer: 'A' },
              { num: 17, text: 'Evidence that a popular hobby can unintentionally harm wild insects', answer: 'E' },
              { num: 18, text: 'Social advantages gained by residents living near community meadows', answer: 'F' }
            ]
          },
          {
            id: 'c1-p2-g2',
            type: 'matching',
            range: '19–22',
            title: 'Questions 19–22',
            instructions: 'Look at the following statements (Questions 19–22) and the list of researchers below.\n\nMatch each statement with the correct researcher, A–D.',
            optionsLabel: 'List of Researchers',
            options: [
              { value: 'A', text: 'Dr Elena Morales' },
              { value: 'B', text: 'Professor Hiroshi Tanaka' },
              { value: 'C', text: 'Dr Clara Jensen' },
              { value: 'D', text: 'Samuel Okafor' }
            ],
            items: [
              { num: 19, text: 'Joining separate green spaces with planted corridors significantly boosts insect numbers.', answer: 'B' },
              { num: 20, text: 'Neat edging helps local people accept wilder-looking park areas.', answer: 'A' },
              { num: 21, text: 'Adding more managed hives does not automatically help wild pollinator conservation.', answer: 'C' },
              { num: 22, text: 'Shared wildflower projects strengthen social relationships in underserved areas.', answer: 'D' }
            ]
          },
          {
            id: 'c1-p2-g3',
            type: 'gap_fill',
            range: '23–26',
            title: 'Questions 23–26',
            instructions: 'Complete the summary below.\n\nChoose ONE WORD ONLY from the passage for each answer.',
            blocks: [
              {
                heading: 'Managing Hazards in Urban Habitats',
                lines: [
                  'Cities can protect nocturnal pollinators such as {{23}} by replacing blue-white LEDs with warmer {{24}} lighting and installing motion-activated dimming.',
                  'Meanwhile, researchers warn that dense rooftop colonies of managed {{25}} can strip neighbourhoods of nectar, leaving smaller solitary bees struggling to find food during flower-scarce {{26}}.'
                ]
              }
            ],
            items: [
              { num: 23, answer: 'moths' },
              { num: 24, answer: 'amber' },
              { num: 25, answer: 'honeybees' },
              { num: 26, answer: 'summers' }
            ]
          }
        ]
      },
      {
        part: 3,
        label: 'Passage 3',
        title: 'The Paradox of Digital Preservation',
        subtitle: 'Why our most abundant era of information may leave the fewest lasting traces',
        paragraphs: [
          {
            label: 'A',
            text: 'Future historians may look back on the early twenty-first century with a curious sense of frustration. Humanity currently produces more text, photography, scientific data, and audio recordings in a single afternoon than entire empires generated across centuries. Yet the physical fragility of digital media means that a startling fraction of this cultural output could vanish within decades. Archivists have coined the phrase “digital dark age” to describe the irony whereby a society obsessed with recording everything relies on formats far more perishable than ancient clay tablets or rag-paper books.'
          },
          {
            label: 'B',
            text: 'The threat stems from two distinct failures: physical decay and technological obsolescence. Magnetic tapes lose alignment within ten to thirty years; optical discs delaminate when exposed to heat or humidity; even solid-state drives eventually leak electrical charge if left unpowered. Equally serious is the rapid turnover of software and hardware ecosystems. A perfectly intact file stored on a floppy disk or saved in a proprietary word-processing format from 1994 is effectively unreadable unless someone maintains both compatible reading machinery and functioning decoding software. Preservation therefore requires not merely safe storage, but continuous active intervention.'
          },
          {
            label: 'C',
            text: 'To address obsolescence, digital archivists rely chiefly on two strategies: migration and emulation. Migration involves periodically converting files from outdated formats into contemporary open standards before the old specifications disappear. While effective for plain text and simple images, migration risks altering subtle layout details, interactive animations, or metadata with each successive conversion. Emulation takes the opposite approach, recreating obsolete operating environments in software so that historical files can run unchanged inside a simulated computer. Emulation preserves the authentic user experience—crucial for early video games and multimedia art—but demands sustained engineering expertise to keep the emulators themselves compatible with future devices.'
          },
          {
            label: 'D',
            text: 'Beyond technical hurdles lie thornier legal and economic obstacles. Copyright frameworks drafted for printed books routinely restrict libraries from making backup copies or bypassing copy-protection locks, even when commercial publishers have long since gone bankrupt. Meanwhile, cloud storage creates an illusion of permanence. When consumers purchase digital films, journals, or photographs, they typically acquire only a revocable licence rather than physical ownership. If a platform abruptly ceases operations or alters its business model, decades of personal memories and independent scholarship can evaporate overnight—leaving no archival copy on any library shelf.'
          },
          {
            label: 'E',
            text: 'Curiously, some institutions are turning backward to solve a distinctly modern problem. Several major archives now copy high-value digital files onto microfilm, etched glass discs, or synthetic DNA strands designed to survive centuries without electricity. At the same time, archivists acknowledge that keeping everything is neither feasible nor desirable. Traditional librarians have always practised appraisal—deciding what deserves shelf space and what may be discarded. Embracing selective curation, backed by open file formats and stable public funding, may prove far wiser than chasing the impossible dream of universal permanence.'
          }
        ],
        groups: [
          {
            id: 'c1-p3-g1',
            type: 'mcq',
            range: '27–31',
            title: 'Questions 27–31',
            instructions: 'Choose the correct letter, A, B, C or D.',
            items: [
              {
                num: 27,
                text: 'What is meant by the term “digital dark age” in Paragraph A?',
                options: [
                  { value: 'A', text: 'A period when societies deliberately stopped keeping historical records' },
                  { value: 'B', text: 'The risk that vast amounts of digital records will be lost despite high production' },
                  { value: 'C', text: 'The decline in public interest in ancient physical manuscripts' },
                  { value: 'D', text: 'A global shortage of electricity affecting modern data centres' }
                ],
                answer: 'B'
              },
              {
                num: 28,
                text: 'According to Paragraph B, why is storing an intact file not enough to preserve it?',
                options: [
                  { value: 'A', text: 'Cloud providers automatically delete files older than thirty years' },
                  { value: 'B', text: 'Older files consume dramatically more storage space than modern ones' },
                  { value: 'C', text: 'Compatible hardware and software required to read it may become unavailable' },
                  { value: 'D', text: 'Floppy disks cannot be kept in temperature-controlled buildings' }
                ],
                answer: 'C'
              },
              {
                num: 29,
                text: 'What drawback does the writer identify in migration?',
                options: [
                  { value: 'A', text: 'It prevents files from being converted into open standards' },
                  { value: 'B', text: 'Each conversion can subtly degrade formatting or extra information' },
                  { value: 'C', text: 'It only works for multimedia art and early video games' },
                  { value: 'D', text: 'It requires purchasing original vintage computers' }
                ],
                answer: 'B'
              },
              {
                num: 30,
                text: 'Why does the writer describe cloud storage as creating “an illusion of permanence”?',
                options: [
                  { value: 'A', text: 'Files hosted online are rarely backed up on hard drives' },
                  { value: 'B', text: 'Users lack true ownership and may lose access if a company closes' },
                  { value: 'C', text: 'Digital journals are strictly illegal for libraries to archive' },
                  { value: 'D', text: 'Consumers prefer buying physical films instead of licences' }
                ],
                answer: 'B'
              },
              {
                num: 31,
                text: 'What overall conclusion does the writer reach in Paragraph E?',
                options: [
                  { value: 'A', text: 'Libraries must attempt to store every digital file ever created' },
                  { value: 'B', text: 'Microfilm should replace all computer servers worldwide' },
                  { value: 'C', text: 'Thoughtful selection and open standards offer the most practical path forward' },
                  { value: 'D', text: 'Appraisal is an outdated concept that belongs only to printed books' }
                ],
                answer: 'C'
              }
            ]
          },
          {
            id: 'c1-p3-g2',
            type: 'ynng',
            range: '32–36',
            title: 'Questions 32–36',
            instructions: 'Do the following statements agree with the claims of the writer in Reading Passage 3?\n\nIn boxes 32–36, select:\nYES — if the statement agrees with the claims of the writer\nNO — if the statement contradicts the claims of the writer\nNOT GIVEN — if it is impossible to say what the writer thinks about this',
            items: [
              {
                num: 32,
                text: 'Ancient clay tablets have proved more durable than many modern digital storage formats.',
                answer: 'YES'
              },
              {
                num: 33,
                text: 'Solid-state drives remain readable indefinitely when disconnected from power.',
                answer: 'NO'
              },
              {
                num: 34,
                text: 'Emulation is generally cheaper to maintain over time than migration.',
                answer: 'NOT GIVEN'
              },
              {
                num: 35,
                text: 'Existing copyright laws often hinder libraries trying to preserve abandoned digital works.',
                answer: 'YES'
              },
              {
                num: 36,
                text: 'Synthetic DNA storage is already inexpensive enough for personal family photo albums.',
                answer: 'NOT GIVEN'
              }
            ]
          },
          {
            id: 'c1-p3-g3',
            type: 'matching',
            range: '37–40',
            title: 'Questions 37–40',
            instructions: 'Complete each sentence with the correct ending, A–F, below.',
            optionsLabel: 'Sentence Endings',
            options: [
              { value: 'A', text: 'must rely on engineers updating them for newer machines.' },
              { value: 'B', text: 'eliminates the need for public funding altogether.' },
              { value: 'C', text: 'is suited to retaining the original look and feel of interactive works.' },
              { value: 'D', text: 'eventually deteriorate physically, especially in damp or warm conditions.' },
              { value: 'E', text: 'involves copying data into current non-proprietary formats.' },
              { value: 'F', text: 'automatically guarantees that cultural history will survive unchanged.' }
            ],
            items: [
              { num: 37, text: 'Optical discs', answer: 'D' },
              { num: 38, text: 'Migration', answer: 'E' },
              { num: 39, text: 'Emulation', answer: 'C' },
              { num: 40, text: 'Emulators themselves', answer: 'A' }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'cam-academic-2',
    title: 'Academic Reading — Practice Test 2',
    source: 'Cambridge-style Academic (3 passages · 40 questions)',
    passages: [
      {
        part: 1,
        label: 'Passage 1',
        title: 'John Harrison and the Quest for Longitude',
        subtitle: 'Solving the most dangerous navigation puzzle of the eighteenth century',
        paragraphs: [
          {
            label: '',
            text: 'In October 1707, a British naval fleet returning from the Mediterranean struck the jagged rocks of the Scilly Isles in thick fog, costing the lives of roughly two thousand sailors. The catastrophe was not caused by poor seamanship or faulty compasses, but by a fundamental flaw in navigation: mariners had no reliable method for determining their longitude—their east–west position—once out of sight of land. Determining latitude had been straightforward for centuries using the angle of the sun or the North Star. Longitude, however, required knowing the exact time back at a fixed reference point, such as Greenwich, and comparing it with local noon. Because the Earth rotates 360 degrees in 24 hours, every four-minute error in timekeeping translates into one degree of longitude, or about sixty nautical miles at the equator.'
          },
          {
            label: '',
            text: 'In response to public outcry, the British Parliament passed the Longitude Act of 1714, offering a staggering reward of £20,000—equivalent to millions today—for a method accurate to within half a degree on a voyage to the West Indies. Most leading astronomers assumed the solution lay in the heavens, specifically by tracking the intricate motion of the moon against background stars. A mechanical clock carried aboard a rolling, humid ship seemed wildly impractical: pendulum clocks stopped when pitched by waves, metal springs expanded in tropical heat and contracted in Arctic cold, and lubricating oils thickened into sticky sludge.'
          },
          {
            label: '',
            text: 'Enter John Harrison, a self-educated carpenter and clockmaker from rural Yorkshire. Without university training or patronage from the Royal Society, Harrison possessed an unrivalled instinct for materials and friction. Earlier in his career he had built a wooden tower clock that used naturally oily lignum vitae hardwood for its gears, removing the need for lubricants altogether. Between 1730 and 1759 he constructed three monumental marine timekeepers—H1, H2, and H3—replacing conventional pendulums with linked, counter-balanced bar mechanisms unaffected by a ship’s motion, and pairing brass with steel strips to cancel out temperature changes.'
          },
          {
            label: '',
            text: 'Although each prototype represented a leap forward, Harrison made a startling pivot in the 1750s. Observing the surprising accuracy of a pocket watch he had commissioned for personal use, he abandoned the heavy clock designs entirely. His fourth instrument, H4, completed in 1759, measured just thirteen centimetres across and resembled an oversized silver pocket watch. Inside, a rapid, high-frequency balance wheel resisted the rocking of the sea, while tiny diamond bearings minimized friction. On its 1761 transatlantic trial aboard the HMS Deptford to Jamaica, H4 lost a mere 5.1 seconds over 81 days—far exceeding Parliament’s toughest accuracy threshold.'
          },
          {
            label: '',
            text: 'Yet triumph did not immediately bring reward. The Board of Longitude, dominated by astronomers committed to the competing lunar-distance method, repeatedly delayed payment and demanded further tests, insisting that H4’s performance might have been sheer luck. Harrison, by then in his seventies, was forced to hand over the watch and its blueprints while his son William campaigned tirelessly. Only after King George III personally intervened and tested a later duplicate, H5, in his private observatory did Parliament finally grant Harrison a substantial sum in 1773—three years before his death.'
          },
          {
            label: '',
            text: 'Within a few decades, affordable copies of Harrison’s design—soon dubbed marine chronometers—transformed global trade and exploration. Navigators such as Captain James Cook relied on duplicates on Pacific voyages, charting coastlines with unprecedented precision. Though satellites and atomic clocks have replaced brass gears on modern bridges, the intellectual breakthrough remains a monument to practical craftsmanship triumphing over institutional scepticism.'
          }
        ],
        groups: [
          {
            id: 'c2-p1-g1',
            type: 'gap_fill',
            range: '1–7',
            title: 'Questions 1–7',
            instructions: 'Complete the table below.\n\nChoose NO MORE THAN TWO WORDS AND/OR A NUMBER from the passage for each answer.',
            blocks: [
              {
                heading: 'Key Milestones in Solving Longitude',
                table: {
                  headers: ['Date / Period', 'Event or Development', 'Key Detail'],
                  rows: [
                    ['1707', 'Scilly Isles shipwreck', 'Nearly {{1}} sailors died due to navigation error.'],
                    ['1714', 'Longitude Act passed', 'Offered a prize of {{2}} for a reliable method.'],
                    ['Before 1730', 'Wooden tower clock', 'Gears made of {{3}} eliminated the need for oil.'],
                    ['1730–1759', 'H1, H2, and H3 prototypes', 'Used brass and {{4}} to offset temperature shifts.'],
                    ['1759', 'Completion of H4', 'Just {{5}} wide; fitted with tiny {{6}} bearings.'],
                    ['1761', 'HMS Deptford trial', 'Lost only {{7}} during an 81-day voyage to Jamaica.']
                  ]
                }
              }
            ],
            items: [
              { num: 1, answer: ['two thousand', '2000', '2,000'] },
              { num: 2, answer: ['£20,000', '20,000 pounds', '£20000'] },
              { num: 3, answer: ['lignum vitae', 'hardwood', 'lignum vitae hardwood'] },
              { num: 4, answer: 'steel' },
              { num: 5, answer: ['thirteen centimetres', '13 centimetres', '13 cm', 'thirteen cm', '13 centimeters', 'thirteen centimeters'] },
              { num: 6, answer: 'diamond' },
              { num: 7, answer: '5.1 seconds' }
            ]
          },
          {
            id: 'c2-p1-g2',
            type: 'tfng',
            range: '8–13',
            title: 'Questions 8–13',
            instructions: 'Do the following statements agree with the information given in Reading Passage 1?\n\nIn boxes 8–13, select:\nTRUE — if the statement agrees with the information\nFALSE — if the statement contradicts the information\nNOT GIVEN — if there is no information on this',
            items: [
              {
                num: 8,
                text: 'Sailors in 1707 could already calculate latitude accurately using the sun or North Star.',
                answer: 'TRUE'
              },
              {
                num: 9,
                text: 'Most astronomers believed a mechanical clock was the most promising solution to longitude.',
                answer: 'FALSE'
              },
              {
                num: 10,
                text: 'Harrison received financial backing from the Royal Society to build his early clocks.',
                answer: 'FALSE'
              },
              {
                num: 11,
                text: 'Harrison’s design for H4 was inspired by watching a personal pocket watch keep accurate time.',
                answer: 'TRUE'
              },
              {
                num: 12,
                text: 'King George III personally helped arrange a sea trial for H5.',
                answer: 'FALSE'
              },
              {
                num: 13,
                text: 'Captain James Cook wrote a detailed biography praising Harrison’s craftsmanship.',
                answer: 'NOT GIVEN'
              }
            ]
          }
        ]
      },
      {
        part: 2,
        label: 'Passage 2',
        title: 'Sleep, Memory Consolidation, and Cognitive Health',
        subtitle: 'What happens inside the resting brain—and why modern schedules disrupt it',
        paragraphs: [
          {
            label: 'A',
            text: 'For centuries, sleep was dismissed as a passive shutdown of the mind—an inconvenient interval during which productivity halted. Modern neuroimaging and electroencephalography (EEG) have thoroughly shattered that view. Far from going quiet, the sleeping brain performs an intricate sequence of restorative tasks, cycling every ninety minutes between non-rapid eye movement (NREM) sleep and rapid eye movement (REM) sleep. Each stage plays a distinct biological role, regulating hormone release, repairing muscle tissue, and recalibrating emotional circuits essential for daytime judgement.'
          },
          {
            label: 'B',
            text: 'One of the most intensively studied functions of sleep is memory consolidation. Throughout waking hours, new facts and experiences are captured temporarily inside the hippocampus, a seahorse-shaped structure suited to rapid but limited storage. During deep slow-wave NREM sleep, coordinated electrical bursts—known as sleep spindles and sharp-wave ripples—replay those fresh memories at high speed. This neural dialogue transfers fragile daytime impressions into the neocortex, where they are woven into permanent long-term networks alongside prior knowledge.'
          },
          {
            label: 'C',
            text: 'REM sleep contributes a complementary kind of cognitive housekeeping. While deep NREM solidifies declarative facts and physical motor skills, REM dreams appear to loosen rigid associative boundaries. Neuroscientists have repeatedly observed that participants awakened after obtaining adequate REM sleep outperform sleep-deprived peers on creative problem-solving tasks that require linking seemingly unrelated concepts. Simultaneously, the brain’s emotional alarm centre—the amygdala—is reset in the absence of stress hormones like noradrenaline, dampening the raw anxiety attached to difficult memories.'
          },
          {
            label: 'D',
            text: 'Beyond memory, researchers discovered a physical cleansing mechanism operating almost exclusively during deep sleep. Termed the glymphatic system, this network expands the microscopic channels between brain cells, allowing cerebrospinal fluid to flush away metabolic waste products accumulated during waking consciousness. Among the cleared substances is beta-amyloid, a protein fragment linked to the plaques characteristic of Alzheimer’s disease. While a single restless night causes no irreversible damage, decades of chronic sleep restriction are associated with measurably higher neurological risk.'
          },
          {
            label: 'E',
            text: 'Modern lifestyles wage an unprecedented campaign against these ancient rhythms. Evening exposure to glowing screens suppresses melatonin, the hormone signalling nightfall to the body’s internal clock. Rotating shift work forces millions of healthcare, aviation, and logistics employees to eat and wake opposite their biological programming, triggering what chronobiologists call circadian misalignment. Even modest weekday deprivation cannot be fully erased by sleeping late on weekends; laboratory trials show that attention lapses and reaction delays persist despite apparent feelings of recovery.'
          },
          {
            label: 'F',
            text: 'Encouragingly, sleep science is beginning to reshape public policy. Several school districts that pushed morning start times back by forty-five to sixty minutes documented measurable gains in adolescent attendance, mental health, and standardised test performance, alongside a drop in teen traffic accidents. In hospitals, redesigning resident shift schedules reduces diagnostic errors. Recognising adequate sleep not as a luxury but as core cognitive infrastructure may be among the highest-return investments societies can make.'
          }
        ],
        groups: [
          {
            id: 'c2-p2-g1',
            type: 'matching',
            range: '14–19',
            title: 'Questions 14–19',
            instructions: 'Reading Passage 2 has six paragraphs, A–F.\n\nChoose the correct heading for each paragraph from the list of headings below.',
            optionsLabel: 'List of Headings',
            options: [
              { value: 'i', text: 'A nocturnal drainage system that clears neural waste' },
              { value: 'ii', text: 'Policy experiments based on sleep research' },
              { value: 'iii', text: 'How ancient civilisations interpreted dreams' },
              { value: 'iv', text: 'Challenging the myth of an inactive sleeping brain' },
              { value: 'v', text: 'Creative insight and emotional rebalancing during dreaming' },
              { value: 'vi', text: 'Why weekend recovery fails to erase chronic deficits' },
              { value: 'vii', text: 'Shifting fresh memories into durable storage' },
              { value: 'viii', text: 'Pharmaceutical substitutes for natural sleep cycles' }
            ],
            items: [
              { num: 14, text: 'Paragraph A', answer: 'IV' },
              { num: 15, text: 'Paragraph B', answer: 'VII' },
              { num: 16, text: 'Paragraph C', answer: 'V' },
              { num: 17, text: 'Paragraph D', answer: 'I' },
              { num: 18, text: 'Paragraph E', answer: 'VI' },
              { num: 19, text: 'Paragraph F', answer: 'II' }
            ]
          },
          {
            id: 'c2-p2-g2',
            type: 'mcq_multi',
            range: '20–21',
            title: 'Questions 20–21',
            instructions: 'Choose TWO letters, A–E.',
            prompt: 'Which TWO benefits were recorded when school districts delayed morning start times?',
            pick: 2,
            numbers: [20, 21],
            options: [
              { value: 'A', text: 'Reduced teacher absenteeism' },
              { value: 'B', text: 'Improved student attendance' },
              { value: 'C', text: 'Higher enrolment in evening clubs' },
              { value: 'D', text: 'Fewer traffic accidents involving teenagers' },
              { value: 'E', text: 'Lower demand for school buses' }
            ],
            answer: ['B', 'D']
          },
          {
            id: 'c2-p2-g3',
            type: 'gap_fill',
            range: '22–26',
            title: 'Questions 22–26',
            instructions: 'Complete the summary below.\n\nChoose ONE WORD ONLY from the passage for each answer.',
            blocks: [
              {
                heading: 'Inside the Sleeping Brain',
                lines: [
                  'During waking hours, temporary memories are stored inside the {{22}} before slow-wave NREM sleep transfers them to the {{23}} for long-term retention.',
                  'Later, during REM sleep, the absence of stress hormones allows the {{24}} to reset emotionally.',
                  'Deep sleep also activates the {{25}} system, flushing out waste proteins such as beta-amyloid. Unfortunately, glowing screens at night suppress {{26}}, delaying the natural onset of rest.'
                ]
              }
            ],
            items: [
              { num: 22, answer: 'hippocampus' },
              { num: 23, answer: 'neocortex' },
              { num: 24, answer: 'amygdala' },
              { num: 25, answer: 'glymphatic' },
              { num: 26, answer: 'melatonin' }
            ]
          }
        ]
      },
      {
        part: 3,
        label: 'Passage 3',
        title: 'Mapping the Deep Ocean Floor',
        subtitle: 'Why humanity knows the surface of Mars better than Earth’s seabed',
        paragraphs: [
          {
            label: '',
            text: 'It is a sobering cliché of modern science that cartographers possess higher-resolution maps of Mars and the Moon than of the ocean floor covering more than seventy percent of our own planet. The culprit is physics. Radio waves and optical light, which allow orbiting satellites to photograph continental terrain with centimetre precision, are rapidly absorbed by seawater. Beyond a few hundred metres, sunlight disappears entirely into eternal darkness. Consequently, exploring the abyss demands acoustic instruments and painstaking vessel-based surveys rather than effortless orbital snapshots.'
          },
          {
            label: '',
            text: 'Early mariners measured ocean depth by lowering hemp ropes weighted with lead blocks until the line went slack—a laborious process that took hours for a single sounding in deep water. The advent of single-beam sonar in the early twentieth century revolutionized bathymetry by bouncing sound pulses off the seabed and timing their return. Yet single-beam instruments measured only a narrow spot directly beneath a vessel’s keel. It was only in the 1960s and 1970s that multibeam sonar arrays emerged, fanning acoustic pings across wide corridors to reveal towering submarine mountain chains, abyssal plains, and trenches deeper than Mount Everest is tall.'
          },
          {
            label: '',
            text: 'Satellite radar altimetry later supplied a remarkable shortcut. Although radar cannot penetrate seawater, it detects tiny bumps and dips—sometimes only a few centimetres tall—on the ocean’s surface. Because colossal undersea mountains exert slightly stronger gravitational pull, they draw extra water above them, creating subtle surface swells, while deep trenches produce slight depressions. Translating those gravitational ripples allowed oceanographers to infer broad seabed topography globally, though its coarse resolution misses small seamounts and narrow canyons vital to marine currents and submarine cables.'
          },
          {
            label: '',
            text: 'Closing this knowledge gap has become an urgent international undertaking. Initiatives such as Seabed 2030 aim to combine multibeam sonar measurements from research ships, commercial vessels, and autonomous uncrewed surface drones into a unified high-resolution global atlas. Critics sometimes question the cost of mapping waters no human may ever visit. Oceanographers reply that seafloor topography governs global climate circulation by steering deep nutrient-rich currents, dictates how tsunami waves accelerate toward coastal cities, and reveals biodiversity hotspots vulnerable to proposed deep-sea mining.'
          },
          {
            label: '',
            text: 'Paradoxically, even accurate maps carry complex responsibilities. Discovering rich hydrothermal vents or mineral nodules invites competing claims from conservationists seeking marine sanctuaries and industrial consortia pursuing rare metals for battery manufacturing. As detailed seabed charts emerge over the coming decade, humanity will face not merely a technical triumph of exploration, but a profound test of international stewardship over its last largely unmapped frontier.'
          }
        ],
        groups: [
          {
            id: 'c2-p3-g1',
            type: 'mcq',
            range: '27–30',
            title: 'Questions 27–30',
            instructions: 'Choose the correct letter, A, B, C or D.',
            items: [
              {
                num: 27,
                text: 'Why is the ocean floor harder to map from space than the surface of Mars?',
                options: [
                  { value: 'A', text: 'Cloud cover permanently blocks satellites over the oceans' },
                  { value: 'B', text: 'Seawater quickly absorbs the light and radio waves used by satellites' },
                  { value: 'C', text: 'Deep ocean trenches move too rapidly to photograph' },
                  { value: 'D', text: 'International treaties forbid orbital scanning of international waters' }
                ],
                answer: 'B'
              },
              {
                num: 28,
                text: 'What major advance did multibeam sonar bring over single-beam sonar?',
                options: [
                  { value: 'A', text: 'It replaced sound waves with optical lasers' },
                  { value: 'B', text: 'It allowed sailors to measure depth using weighted ropes' },
                  { value: 'C', text: 'It mapped broad corridors rather than a single point under the ship' },
                  { value: 'D', text: 'It eliminated the need for research ships altogether' }
                ],
                answer: 'C'
              },
              {
                num: 29,
                text: 'How does satellite radar altimetry indirectly identify undersea mountains?',
                options: [
                  { value: 'A', text: 'By sending radar beams directly through the deep water column' },
                  { value: 'B', text: 'By detecting tiny surface swells caused by extra gravitational pull' },
                  { value: 'C', text: 'By recording water temperature changes around coastal ports' },
                  { value: 'D', text: 'By tracking the migratory routes of deep-sea mammals' }
                ],
                answer: 'B'
              },
              {
                num: 30,
                text: 'What concern does the writer raise in the final paragraph?',
                options: [
                  { value: 'A', text: 'Global mapping projects are likely to run out of funding before 2030' },
                  { value: 'B', text: 'Autonomous drones cannot withstand severe ocean storms' },
                  { value: 'C', text: 'Detailed charts may trigger tension between protection and commercial mining' },
                  { value: 'D', text: 'Deep-sea batteries perform worse than land-based alternatives' }
                ],
                answer: 'C'
              }
            ]
          },
          {
            id: 'c2-p3-g2',
            type: 'ynng',
            range: '31–35',
            title: 'Questions 31–35',
            instructions: 'Do the following statements agree with the claims of the writer in Reading Passage 3?\n\nIn boxes 31–35, select:\nYES — if the statement agrees with the claims of the writer\nNO — if the statement contradicts the claims of the writer\nNOT GIVEN — if it is impossible to say what the writer thinks about this',
            items: [
              {
                num: 31,
                text: 'Satellite radar altimetry provides enough detail to map narrow underwater canyons reliably.',
                answer: 'NO'
              },
              {
                num: 32,
                text: 'Early rope-and-lead soundings in deep water were slow and demanding.',
                answer: 'YES'
              },
              {
                num: 33,
                text: 'Seabed 2030 relies exclusively on government-owned naval submarines.',
                answer: 'NO'
              },
              {
                num: 34,
                text: 'Commercial fishing fleets receive free access to all Seabed 2030 data within 24 hours.',
                answer: 'NOT GIVEN'
              },
              {
                num: 35,
                text: 'Understanding seafloor shape helps scientists predict how tsunamis travel toward shores.',
                answer: 'YES'
              }
            ]
          },
          {
            id: 'c2-p3-g3',
            type: 'matching',
            range: '36–40',
            title: 'Questions 36–40',
            instructions: 'Complete the summary using the list of words and phrases, A–H, below.',
            optionsLabel: 'Word Bank',
            options: [
              { value: 'A', text: 'climate circulation' },
              { value: 'B', text: 'gravitational pull' },
              { value: 'C', text: 'rare metals' },
              { value: 'D', text: 'submarine cables' },
              { value: 'E', text: 'surface drones' },
              { value: 'F', text: 'acoustic instruments' },
              { value: 'G', text: 'optical lasers' },
              { value: 'H', text: 'biodiversity hotspots' }
            ],
            items: [
              { num: 36, text: 'Because sunlight vanishes deep underwater, mapping requires ______ rather than satellite photos.', answer: 'F' },
              { num: 37, text: 'Subtle differences in ______ create small bumps and dips on the ocean surface.', answer: 'B' },
              { num: 38, text: 'Fine seabed detail is essential for laying ______ safely across ocean basins.', answer: 'D' },
              { num: 39, text: 'Seabed 2030 gathers data from ships as well as uncrewed ______.', answer: 'E' },
              { num: 40, text: 'Industrial groups are eager to extract ______ from deep mineral nodules.', answer: 'C' }
            ]
          }
        ]
      }
    ]
  }
];

export const BUILT_IN_READING_TESTS = [...REAL_READING_TESTS, ...ORIGINAL_TESTS];
