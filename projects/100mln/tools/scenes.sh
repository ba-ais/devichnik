#!/bin/bash
# Generate all scene illustrations. Needs GEMINI_KEY_FILE. Args: style refs dir
P=$(cd "$(dirname "$0")/.." && pwd); OUT=$P/video/assets/scenes; CH=$P/video/assets/character.png; G=$P/tools/gen.py
S1=$1/style1.jpg; S2=$1/style2.jpg
BASE="Vertical 9:16 cartoon illustration. Image 1 is the main character sheet: draw EXACTLY this character (buzz cut, short beard, red-orange mirrored sport sunglasses, black zip hoodie, wide brown trousers, white sneakers). Images 2-3 are style references only: thick clean black outlines, soft cel shading, moody cinematic lighting with magenta neon accents. Setting: Bishkek, Kyrgyzstan. Leave the lower-middle third of the frame visually calm for subtitles. No text, no letters, no logos. Scene:"
gen(){ [ -f "$OUT/$1.png" ] || python3 $G "$OUT/$1.png" "$BASE $2" $CH $S1 $S2; }
gen 01_room "Night, small rented apartment bedroom in a Soviet-era building. The character is seen from behind, standing and staring at a bed with four black duffel bags stuffed with bundles of banknotes, some bundles spilled on the bedspread. Magenta neon light through window blinds, warm bedside lamp." &
gen 02_sit "Medium shot: the character sits on the edge of the bed holding a thick bundle of banknotes, worried expression, sweat drop. Duffel bags behind him, warm lamp light and magenta neon from the window." &
gen 03_yard "Night exterior of a Soviet-era apartment block courtyard in Bishkek, wet asphalt reflecting a magenta neon sign, old parked car, empty, dark and moody. No people. Upper half mostly dark sky and building for a big title." &
gen 04_lift "The character strains to lift a heavy black duffel bag full of money in the bedroom, comic effort face, sweat drops, legs bent. Other bags on the bed." &
wait
gen 05_bills "Top-down close-up of a fan of Kyrgyz som banknotes spread on a floral bedspread, magenta stripes of neon light across them. No character." &
gen 06_lamp "Close-up: the character holds a single banknote up to the bedside lamp, inspecting it suspiciously, one eyebrow raised, sweat drop." &
gen 07_drive "Night, the character driving a car through Bishkek city streets, view from back seat, city lights blurred through windshield, two black duffel bags on the back seat." &
gen 08_bank "Daytime, the character walks towards a modern bank building entrance in Bishkek with a heavy black backpack, seen from behind at three-quarter angle, mountains faintly visible in the distance." &
wait
gen 09_teller "Inside a bank: the character stands at the teller window with an open backpack full of cash bundles on the counter; a female bank teller with glasses looks at it with a polite but cautious expression." &
gen 10_next "Daytime street, the character walks into a different small bank branch with an ATM outside, backpack on, glancing around nervously." &
gen 11_analyst "Office of a financial intelligence analyst: a stern middle-aged man in shirt and tie stares at a computer monitor, a row on the screen highlighted in red, stacks of folders, fluorescent light. The main character is NOT in this scene." &
gen 12_final "Close-up: the character sits on the floor among duffel bags of money, looking straight into the camera, tense, magenta neon light from the window, dramatic." &
wait
ls $OUT

# --- v2: reaction shots ---
gen 13_shock "Extreme close-up of the character's face, mouth open in shock, sweat drops, the red-orange mirrored glasses reflecting stacks of cash, magenta neon rim light, dark room." &
gen 14_drag "The character drags a huge heavy black duffel bag across the apartment floor with both hands, leaning back with all his weight, straining face, sweat flying, comic exaggeration." &
gen 15_crushed "Comic scene: the character lies flat on the floor, squashed under an enormous pile of black duffel bags overflowing with banknotes, only his head, glasses and one hand sticking out, dazed face." &
gen 16_paranoid "The character peeks through the slats of window blinds with two fingers, paranoid expression, magenta neon light striping his face, night." &
wait
gen 17_smirk "Medium close-up: the character smirks slyly, one eyebrow raised over his glasses, holding a small neat bundle of banknotes, feeling clever, warm lamp light." &
gen 18_smug "Inside a different bank branch: the character confidently slides a small bundle of cash across the counter to a male teller, smug grin, daytime light." &
gen 19_screen "Close-up of a computer monitor in a dim office: a bank transaction report table with one row highlighted in red and a small ID photo of the main character (cartoon, glasses) in the corner. Reflection of fluorescent light on the screen." &
gen 20_sweat "Extreme close-up of the character's face, very nervous, big sweat drop running down the temple, red alert light reflected in his glasses, dark background." &
wait
ls $OUT | wc -l
