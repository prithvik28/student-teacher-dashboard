// Study-plan suggestions, keyed by TOPIC NAME (the topics in scripts/courseData.js SUBJECTS,
// plus the small test dataset in scripts/demoData.js). 3 short, concrete practice ideas per topic.
// No AI needed: the plan is built from this map, so it works with no OpenAI key.
// Add a topic here when you add it to courseData.js; unknown topics fall back to GENERIC below.
export const STUDY_TEMPLATES = {
  // ---- Maths ----
  Calculus: [
    'Re-derive the power, product and chain rules, then do 10 mixed differentiation questions.',
    'Practise 5 definite integrals a day and check each answer by differentiating it back.',
    'Sketch 3 curves using first and second derivatives (turning points, concavity).',
  ],
  Matrices: [
    'Do 5 matrix multiplications by hand, checking the order (rows × columns) first.',
    'Find the determinant and inverse of three 2×2 and two 3×3 matrices.',
    'Solve 3 systems of equations with the matrix method and verify by substitution.',
  ],
  Probability: [
    'Write out the sample space for 5 dice/coin/card problems before calculating.',
    'Practise 8 conditional probability questions using a tree diagram.',
    'Make a one-page sheet of formulas (addition rule, Bayes) with one worked example each.',
  ],
  'Differential Equations': [
    'Classify 10 equations by order and type (separable, linear) before solving any.',
    'Solve 5 separable equations and check each solution by substituting it back.',
    'Practise 3 first-order linear equations with the integrating factor method.',
  ],
  // ---- Physics ----
  Mechanics: [
    'Draw a free-body diagram for every problem before writing equations (do 6).',
    'Solve 5 problems with the equations of motion, writing units at every step.',
    'Do 3 work–energy problems and compare with the force method.',
  ],
  Optics: [
    'Draw ray diagrams for a convex lens with the object at 4 different positions.',
    'Practise 6 lens/mirror formula questions, paying attention to sign convention.',
    'Revise refraction and total internal reflection with 3 numerical problems.',
  ],
  Electrostatics: [
    "Solve 5 Coulomb's law problems with 2–3 charges, adding forces as vectors.",
    'Sketch field lines for 3 charge arrangements and explain the pattern in words.',
    'Practise 4 questions on potential and capacitors (series and parallel).',
  ],
  'Modern Physics': [
    'Make a timeline card: photoelectric effect, Bohr model, de Broglie, with one formula each.',
    'Solve 5 photoelectric-effect numericals (work function, stopping potential).',
    'Practise 3 half-life / radioactive decay questions using a table of values.',
  ],
  // ---- Chemistry ----
  'Atomic Structure': [
    'Write electronic configurations for the first 30 elements from memory, then check.',
    'Practise 5 questions on quantum numbers and which orbitals are allowed.',
    'Summarise the Bohr and quantum models on one page with a labelled diagram.',
  ],
  'Chemical Bonding': [
    'Draw Lewis structures for 10 molecules and count lone pairs.',
    'Predict the shape of 8 molecules with VSEPR and give the bond angles.',
    'Compare ionic, covalent and metallic bonding in a table with 2 examples each.',
  ],
  Thermodynamics: [
    'Write the sign conventions for q, w and ΔH and solve 5 first-law problems.',
    "Practise 4 Hess's law questions by rearranging given equations.",
    'Do 3 questions predicting spontaneity with ΔG = ΔH − TΔS.',
  ],
  'Organic Basics': [
    'Name 15 compounds with IUPAC rules, then draw structures from 10 names.',
    'Make flashcards for the main functional groups with one example each.',
    'Practise 5 isomer questions (structural and geometric).',
  ],
  // ---- English ----
  Grammar: [
    'Do one 20-question exercise on tenses and subject–verb agreement, then review every mistake.',
    'Rewrite 10 sentences from active to passive voice and back.',
    'Correct the errors in 2 short paragraphs and note the rule behind each fix.',
  ],
  Comprehension: [
    'Read one editorial a day and write a 3-line summary of its main argument.',
    'Practise 2 timed comprehension passages and underline the evidence for each answer.',
    'List 5 new words from each passage with their meaning in context.',
  ],
  'Essay Writing': [
    'Write a 5-point outline (intro, 3 points, conclusion) for 3 different topics.',
    'Write one 300-word essay a week and check it against a simple rubric.',
    'Practise 5 strong opening lines and 5 linking phrases between paragraphs.',
  ],
  Communication: [
    'Record a 2-minute talk on a familiar topic and note pauses and filler words.',
    'Draft 3 formal emails (request, complaint, thank-you) with a clear subject line.',
    'Practise a short group-discussion opening and closing with a classmate.',
  ],
  // ---- Computer Lab ----
  'HTML & CSS': [
    'Build a one-page profile with semantic tags (header, main, section, footer).',
    'Recreate a simple card layout using Flexbox, then again with CSS Grid.',
    'Make the page responsive with one media query and test it at phone width.',
  ],
  JavaScript: [
    'Solve 5 small array problems with map, filter and reduce.',
    'Build a to-do list that adds and removes items with DOM events.',
    'Write 3 functions that use fetch with async/await and handle errors.',
  ],
  'Node & Express': [
    'Create an Express app with GET and POST routes that return JSON.',
    'Add one middleware (logging or validation) and explain the order it runs in.',
    'Practise status codes: return 400, 404 and 500 correctly in 3 routes.',
  ],
  MongoDB: [
    'Write 10 find() queries with filters, projection and sort on a sample collection.',
    'Design a schema for a small app and decide what to embed vs reference.',
    'Practise insertMany, updateOne and deleteMany on test data.',
  ],
  // ---- Topics in the small automated-test dataset ----
  Limits: [
    'Evaluate 10 limits by direct substitution, factorising and rationalising.',
    'Practise 4 limits at infinity by dividing by the highest power.',
    'Sketch 3 graphs and read the left and right limits from them.',
  ],
  Derivatives: [
    'Do 10 derivatives using the power, product, quotient and chain rules.',
    'Find the slope of the tangent at a point for 5 curves.',
    'Solve 3 rate-of-change word problems.',
  ],
  Integrals: [
    'Practise 10 standard integrals from the formula sheet.',
    'Solve 5 integrals by substitution, checking by differentiating.',
    'Find the area under 3 curves with definite integrals.',
  ],
  Kinematics: [
    'Solve 5 problems with v = u + at and s = ut + ½at², listing knowns first.',
    'Draw and interpret 3 velocity–time graphs.',
    'Practise 3 projectile motion questions.',
  ],
  'Laws of Motion': [
    'Draw free-body diagrams for 6 situations (inclines, pulleys, lifts).',
    'Solve 5 F = ma problems with friction.',
    'Explain Newton’s third law with 3 everyday examples.',
  ],
};

export const GENERIC = (topic) => [
  `Re-read your class notes on ${topic} and write a one-page summary in your own words.`,
  `Solve 5 practice questions on ${topic}, starting with the easiest, and check every answer.`,
  `Note what you got wrong in ${topic} and ask your teacher about one of those questions this week.`,
];

// A one-line focus that depends on how the topic is going (band from config/analytics.js).
export const FOCUS = {
  remedial: 'Remedial learning recommended: start from the basics, 20–30 minutes a day on this topic this week.',
  needs_improvement: 'Close the gaps: 3 short practice sessions this week.',
  satisfactory: 'Push it higher: 2 practice sessions with harder questions this week.',
  strong: 'Keep it fresh: one revision session this week.',
};

export function suggestionsFor(topicName) {
  return STUDY_TEMPLATES[topicName] || GENERIC(topicName);
}
