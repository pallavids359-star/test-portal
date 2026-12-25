// Writes sample Excel files (300 invented students and a 75-question paper) into the samples folder.
const fs = require('node:fs'), path = require('node:path'), X = require('../excel.js');
// chapter | concept | difficulty | question | correct ; wrong ; wrong ; wrong (a single value = numerical) | solution
const BANK={Physics:`Alternating Current|Resonance in series LCR|Easy|At resonance, the impedance of a series LCR circuit is equal to|R;ωL;1/(ωC);zero|At resonance ωL = 1/(ωC). The two reactances cancel, so Z = R.
Alternating Current|AC applied to an inductor|Medium|A 0.5 H inductor is connected to a 220 V, 50 Hz supply. Its reactance is about|157 Ω;100 Ω;314 Ω;50 Ω|X = 2πfL = 314 × 0.5 = 157 Ω.
Alternating Current|Power factor|Medium|A series AC circuit has resistance 30 Ω and net reactance 40 Ω. Its power factor is|0.6;0.8;0.75;1.0|Z = √(30² + 40²) = 50 Ω, so cos φ = 30/50 = 0.6.
Alternating Current|Transformer|Easy|An ideal transformer has 200 primary turns and 1000 secondary turns. If the primary is at 220 V, the secondary voltage is|1100 V;44 V;220 V;5500 V|Vs = 220 × 1000/200 = 1100 V.
Current Electricity|Combination of resistors|Easy|Resistors of 3 Ω and 6 Ω are in parallel, and the pair is in series with 4 Ω. The total resistance is|6 Ω;13 Ω;2 Ω;4.5 Ω|3 and 6 in parallel give 2 Ω. Adding 4 Ω gives 6 Ω.
Current Electricity|Internal resistance|Medium|A 12 V cell of internal resistance 1 Ω drives a 5 Ω resistor. The terminal voltage is|10 V;12 V;2 V;11 V|I = 12/6 = 2 A, so V = 12 − 2 × 1 = 10 V.
Current Electricity|Resistance and geometry|Medium|A wire of resistance R is stretched to twice its length at constant volume. Its new resistance is|4R;2R;R/2;R/4|Length doubles and area halves, so resistance becomes 4R.
Current Electricity|Wheatstone bridge|Hard|In a balanced bridge P/Q = R/S with P = 10 Ω, Q = 20 Ω and R = 15 Ω. The value of S is|30 Ω;7.5 Ω;25 Ω;13.3 Ω|S = QR/P = 20 × 15/10 = 30 Ω.
Laws of Motion|Friction|Medium|A 5 kg block on a floor (kinetic friction 0.2) is pushed horizontally with 20 N. Taking g = 10 m/s², its acceleration is|2 m/s²;4 m/s²;1 m/s²;3 m/s²|Friction = 0.2 × 50 = 10 N, so a = (20 − 10)/5 = 2 m/s².
Laws of Motion|Connected bodies|Medium|Masses of 3 kg and 2 kg hang over a light frictionless pulley. Taking g = 10 m/s², the acceleration is|2 m/s²;5 m/s²;10 m/s²;1 m/s²|a = (3 − 2) × 10/(3 + 2) = 2 m/s².
Laws of Motion|Banking of roads|Hard|A road of radius 40 m is banked for 20 m/s without friction. Taking g = 10 m/s², the banking angle is|45°;30°;60°;37°|tan θ = v²/(rg) = 400/400 = 1, so θ = 45°.
Rotational Motion|Moment of inertia|Easy|The moment of inertia of a solid sphere about its diameter is|(2/5)MR²;(2/3)MR²;(1/2)MR²;MR²|This is the standard result for a uniform solid sphere.
Rotational Motion|Angular momentum|Medium|A skater spinning at 4 rad/s halves her moment of inertia. Her new angular speed is|8 rad/s;2 rad/s;4 rad/s;16 rad/s|Iω is conserved, so halving I doubles ω.
Rotational Motion|Rolling motion|Hard|A solid cylinder rolls without slipping from rest down a height h. Its final speed is|√(4gh/3);√(2gh);√(gh);√(10gh/7)|mgh = ½mv² + ¼mv² = ¾mv², so v = √(4gh/3).
Thermodynamics|First law|Easy|A gas absorbs 500 J of heat and does 200 J of work. Its internal energy increases by|300 J;700 J;200 J;500 J|ΔU = Q − W = 500 − 200 = 300 J.
Thermodynamics|Carnot engine|Medium|A Carnot engine works between 500 K and 300 K. Its efficiency is|40%;60%;67%;20%|η = 1 − 300/500 = 0.4.
Thermodynamics|Adiabatic process|Hard|A monatomic ideal gas (γ = 5/3) is compressed adiabatically to 1/8 of its volume. Its absolute temperature becomes|4 times;2 times;8 times;16 times|TV^(γ−1) is constant, so the factor is 8^(2/3) = 4.
Ray Optics|Thin lens|Medium|An object is 30 cm from a convex lens of focal length 20 cm. The image distance is|60 cm;12 cm;30 cm;40 cm|1/v = 1/20 − 1/30 = 1/60, so v = 60 cm.
Ray Optics|Total internal reflection|Medium|The critical angle for a medium of refractive index 2 in air is|30°;45°;60°;90°|sin C = 1/2, so C = 30°.
Modern Physics|Photoelectric effect|Medium|Photons of 5 eV fall on a metal of work function 2 eV. The stopping potential is|3 V;7 V;2 V;5 V|Maximum kinetic energy = 5 − 2 = 3 eV, so the stopping potential is 3 V.
Modern Physics|Radioactive decay|Medium|A sample has 800 radioactive nuclei. How many are left after 3 half-lives?|100|800/2³ = 100.
Alternating Current|RMS value|Easy|The peak value of an AC voltage is 141.4 V. Find its RMS value in volts, to the nearest integer.|100|141.4/√2 ≈ 100 V.
Rotational Motion|Torque|Medium|A torque of 20 N m acts on a body with moment of inertia 4 kg m². Find the angular acceleration in rad/s².|5|α = τ/I = 20/4 = 5 rad/s².
Laws of Motion|Impulse|Easy|A force of 50 N acts for 0.2 s. Find the change in momentum in kg m/s.|10|Impulse = 50 × 0.2 = 10 kg m/s.
Ray Optics|Spherical mirrors|Hard|An object is 15 cm from a concave mirror of focal length 10 cm. Find the image distance from the mirror in cm (magnitude).|30|1/v = 1/10 − 1/15 = 1/30, so the image is 30 cm away.`,
Chemistry:`Solutions|Molarity|Easy|4 g of NaOH (molar mass 40 g/mol) is dissolved to make 500 mL of solution. Its molarity is|0.2 M;0.1 M;0.4 M;0.05 M|0.1 mol/0.5 L = 0.2 M.
Solutions|Raoult's law|Medium|A pure solvent has vapour pressure 100 mmHg. With a non-volatile solute of mole fraction 0.1, the vapour pressure is|90 mmHg;10 mmHg;110 mmHg;80 mmHg|p = 0.9 × 100 = 90 mmHg.
Solutions|van't Hoff factor|Medium|The van't Hoff factor for completely dissociated K₂SO₄ is|3;2;4;1|It gives 2 K⁺ and 1 SO₄²⁻, a total of 3 ions.
Solutions|Elevation of boiling point|Hard|For 1 mol/kg NaCl in water (Kb = 0.52 K kg/mol, complete dissociation), the boiling point rises by|1.04 K;0.52 K;0.26 K;1.56 K|ΔT = iKbm = 2 × 0.52 × 1 = 1.04 K.
Equilibrium|pH of strong acids|Easy|The pH of 0.01 M HCl is|2;1;12;0.01|pH = −log(10⁻²) = 2.
Equilibrium|Kp and Kc|Medium|For N₂ + 3H₂ ⇌ 2NH₃, the value of Δn in Kp = Kc(RT)^Δn is|−2;2;−1;0|Δn = 2 − (1 + 3) = −2.
Equilibrium|Buffer solutions|Medium|A buffer has equal concentrations of a weak acid (pKa 4.76) and its salt. Its pH is|4.76;7.00;9.24;2.38|pH = pKa + log 1 = 4.76.
Equilibrium|Solubility product|Hard|A salt AB has Ksp = 1 × 10⁻¹⁰. Its molar solubility in water is|1 × 10⁻⁵ M;1 × 10⁻¹⁰ M;1 × 10⁻²⁰ M;5 × 10⁻¹¹ M|Ksp = s², so s = 10⁻⁵ M.
Electrochemistry|Cell EMF|Medium|E°(Zn²⁺/Zn) = −0.76 V and E°(Cu²⁺/Cu) = +0.34 V. The standard EMF of the Zn–Cu cell is|1.10 V;0.42 V;−1.10 V;−0.42 V|E° = 0.34 − (−0.76) = 1.10 V.
Electrochemistry|Faraday's laws|Medium|The charge needed to deposit 1 mol of aluminium from Al³⁺ is|3 F;1 F;2 F;6 F|Each Al³⁺ ion needs 3 electrons.
Electrochemistry|Nernst equation|Hard|For a one-electron cell at 298 K, when Q rises from 1 to 10 the EMF|falls by 0.059 V;rises by 0.059 V;falls by 0.118 V;does not change|E = E° − 0.059 log Q, so it falls by 0.059 V.
Chemical Kinetics|Units of rate constant|Easy|The unit of a first-order rate constant is|s⁻¹;mol L⁻¹ s⁻¹;L mol⁻¹ s⁻¹;no unit|Rate = k[A], so k has the unit s⁻¹.
Chemical Kinetics|Half-life|Medium|A first-order reaction has k = 0.0693 s⁻¹. Its half-life is|10 s;1 s;100 s;6.93 s|t½ = 0.693/0.0693 = 10 s.
Chemical Bonding|Hybridisation|Easy|The hybridisation of sulphur in SF₆ is usually described as|sp³d²;sp³d;sp³;sp²|Six bond pairs around sulphur correspond to sp³d².
Chemical Bonding|VSEPR shapes|Medium|The shape of XeF₂ is|linear;bent;trigonal planar;T-shaped|Two bond pairs and three equatorial lone pairs give a linear shape.
Chemical Bonding|Bond order|Hard|The bond order of N₂⁺ is|2.5;3;2;1.5|N₂ has bond order 3. Removing one bonding electron gives 2.5.
Coordination Compounds|Oxidation state|Medium|The oxidation state of cobalt in [Co(NH₃)₆]Cl₃ is|+3;+2;+6;0|NH₃ is neutral and there are three Cl⁻, so cobalt is +3.
Coordination Compounds|Magnetic behaviour|Hard|The number of unpaired electrons in [Fe(CN)₆]⁴⁻ is|0;4;2;1|Fe²⁺ is d⁶. The strong-field ligand CN⁻ pairs all six electrons.
Hydrocarbons|Markovnikov addition|Medium|Propene reacts with HBr in the absence of peroxide to give mainly|2-bromopropane;1-bromopropane;1,2-dibromopropane;3-bromopropene|Addition goes through the more stable secondary carbocation.
Hydrocarbons|Acidity|Medium|Which of these is the most acidic?|Ethyne;Ethene;Ethane;Methane|The sp carbon in ethyne holds the negative charge best.
Equilibrium|pH of strong bases|Easy|Find the pH of a solution at 25 °C with [OH⁻] = 10⁻³ M.|11|pOH = 3, so pH = 14 − 3 = 11.
Chemical Kinetics|First-order decay|Medium|What percentage of a first-order reactant remains after 2 half-lives?|25|½ × ½ = ¼, which is 25%.
Chemical Bonding|Lone pairs|Medium|Find the number of lone pairs on xenon in XeF₂.|3|8 valence electrons minus 2 used in bonds leaves 6, or 3 lone pairs.
Coordination Compounds|Coordination number|Hard|Find the coordination number of cobalt in [Co(en)₃]³⁺.|6|Each ethylenediamine is bidentate, so 3 × 2 = 6.
Solutions|Molality|Easy|18 g of glucose (molar mass 180 g/mol) is dissolved in 500 g of water. Find the molality in mol/kg.|0.2|0.1 mol/0.5 kg = 0.2 mol/kg.`,
Mathematics:`Matrices|Determinants|Easy|The determinant of the matrix with rows (2, 3) and (1, 4) is|5;11;8;−5|2 × 4 − 3 × 1 = 5.
Matrices|Scalar multiples|Medium|A is a 3 × 3 matrix with det A = 2. Then det(3A) is|54;6;18;162|det(3A) = 3³ × 2 = 54.
Matrices|Adjoint|Hard|A is a 3 × 3 matrix with det A = 5. Then det(adj A) is|25;5;125;1/5|det(adj A) = (det A)^(3−1) = 25.
Matrices|Skew-symmetric matrices|Medium|The determinant of any real skew-symmetric matrix of order 3 is|0;1;−1;3|det A = det Aᵀ = −det A for odd order, so det A = 0.
Differentiation|Chain rule|Easy|The derivative of sin(x²) is|2x cos(x²);cos(x²);2x sin(x²);−2x cos(x²)|Differentiate the outside, then multiply by 2x.
Differentiation|Maxima and minima|Medium|The maximum value of 6x − x² is|9;6;3;12|6x − x² = 9 − (x − 3)², so the maximum is 9.
Differentiation|Monotonicity|Hard|The function x³ − 3x is decreasing on|(−1, 1);(1, ∞);(−∞, −1);(0, 3)|The derivative 3(x² − 1) is negative for −1 < x < 1.
Limits|Standard limits|Medium|The limit of (sin 3x)/x as x → 0 is|3;1;1/3;0|(sin 3x)/x = 3 × (sin 3x)/(3x) → 3.
Limits|Exponential limits|Hard|The limit of (1 + 2/x)^x as x → ∞ is|e²;e;2e;1|(1 + a/x)^x → e^a, with a = 2.
Integration|Definite integrals|Easy|The value of ∫₀¹ 3x² dx is|1;3;1/3;2|x³ from 0 to 1 is 1.
Integration|Properties of integrals|Hard|The integral of sin x/(sin x + cos x) from 0 to π/2 is|π/4;π/2;1;0|Replacing x by π/2 − x and adding gives 2I = π/2.
Integration|Area under curves|Medium|The area under y = x² from x = 0 to x = 3 is|9;27;3;6|x³/3 from 0 to 3 = 9.
Probability|Classical probability|Easy|Two fair dice are rolled. The probability that the sum is 7 is|1/6;1/12;7/36;5/36|6 of the 36 outcomes give 7.
Probability|Conditional probability|Medium|P(A ∩ B) = 0.2 and P(B) = 0.5. Then P(A given B) is|0.4;0.1;0.7;0.25|0.2/0.5 = 0.4.
Probability|Independent events|Hard|A and B are independent with P(A) = 0.5 and P(B) = 0.4. Then P(A ∪ B) is|0.7;0.9;0.2;0.5|0.5 + 0.4 − 0.5 × 0.4 = 0.7.
Vectors|Dot product|Medium|Vectors 2i + λj + k and i − 2j + 4k are perpendicular. The value of λ is|3;−3;2;6|2 − 2λ + 4 = 0, so λ = 3.
Vectors|Cross product|Medium|Two vectors have magnitudes 3 and 4 with 30° between them. The magnitude of their cross product is|6;12;6√3;3|3 × 4 × sin 30° = 6.
Coordinate Geometry|Circles|Medium|The radius of the circle x² + y² − 4x − 6y − 12 = 0 is|5;25;√13;12|(x − 2)² + (y − 3)² = 25.
Coordinate Geometry|Parabola|Easy|The focus of the parabola y² = 12x is|(3, 0);(0, 3);(12, 0);(−3, 0)|4a = 12, so a = 3.
Coordinate Geometry|Ellipse|Hard|The eccentricity of x²/25 + y²/16 = 1 is|3/5;4/5;9/25;5/3|e = √(1 − 16/25) = 3/5.
Probability|Binomial distribution|Medium|Find the mean of a binomial distribution with n = 20 and p = 0.3.|6|Mean = np = 6.
Matrices|Trace|Easy|Find the trace of 4I, where I is the 3 × 3 identity matrix.|12|4 + 4 + 4 = 12.
Vectors|Magnitude|Easy|Find the magnitude of the vector 2i + 3j + 6k.|7|√(4 + 9 + 36) = 7.
Integration|Definite integrals|Medium|Find the value of ∫₀² (2x + 1) dx.|6|x² + x from 0 to 2 = 6.
Coordinate Geometry|Distance from a line|Hard|Find the distance from the point (3, 4) to the line 3x + 4y = 0.|5|(9 + 16)/5 = 5.`};

const F = 'Aarav Ananya Bhavana Charan Deepika Eshwar Gagan Harini Ishaan Jyothi Karthik Lavanya Manoj Nisha Pranav Rakshita Sanjay Tejas Usha Vikram'.split(' '), S = 'Acharya Bhat Desai Gowda Hegde Iyer Joshi Kulkarni Naik Patil Rao Shetty Reddy Murthy Prasad'.split(' ');
(async () => {
  const dir = path.join(__dirname, '../samples'); let n = 0; const q = [];
  for (const [sub, t] of Object.entries(BANK)) for (const l of t.split('\n')) {
    const [ch, co, df, tx, an, so] = l.split('|'), o = an.split(';'), k = (++n * 7) % 4, num = o.length < 2, w = o.slice(1); if (!num) w.splice(k, 0, o[0]);
    q.push([n, sub, num ? 'Numerical' : 'MCQ', tx, ...(num ? ['', '', '', ''] : w), num ? an : 'ABCD'[k], so, ch, co, df, '', '']);
  }
  fs.writeFileSync(path.join(dir, 'sample-questions.xlsx'), await X.book('Questions', X.QH, q, X.QW));
  fs.writeFileSync(path.join(dir, 'sample-students.xlsx'), await X.book('Students', X.SH, Array.from({ length: 300 }, (_, i) => [F[i % 20] + ' ' + S[(i % 20 + Math.floor(i / 20)) % 15], 'JE27' + String(i + 1).padStart(3, '0'), '12', ['Star', 'Pace', 'Rise'][i % 3], 'ABCD'[i % 4]]), [28, 16, 10, 14, 10]));
  console.log('Sample files are in', dir);
})();
