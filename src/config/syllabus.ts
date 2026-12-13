import { BiologyGroup, ChapterConfig, ChemistryGroup, Subject } from '../types';

/**
 * Editable single-source-of-truth config for all 94 NEET UG chapters (Section 3).
 * Physics: 28 chapters (no sub-division)
 * Chemistry: 30 chapters (Physical, Inorganic, Organic)
 * Biology: 36 chapters (Botany, Zoology)
 */
export const CHAPTERS: ChapterConfig[] = [
  // PHYSICS (28 chapters, no sub-division)
  { id: 'phy-01', name: 'Units and Measurements', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-02', name: 'Motion in a Straight Line', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-03', name: 'Motion in a Plane', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-04', name: 'Laws of Motion', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-05', name: 'Work, Energy and Power', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-06', name: 'System of Particles and Rotational Motion', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-07', name: 'Gravitation', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-08', name: 'Mechanical Properties of Solids', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-09', name: 'Mechanical Properties of Fluids', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-10', name: 'Thermal Properties of Matter', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-11', name: 'Thermodynamics', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-12', name: 'Kinetic Theory', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-13', name: 'Oscillations', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-14', name: 'Waves', subject: 'Physics', classLevel: 11, group: null },
  { id: 'phy-15', name: 'Electric Charges and Fields', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-16', name: 'Electrostatic Potential and Capacitance', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-17', name: 'Current Electricity', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-18', name: 'Moving Charges and Magnetism', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-19', name: 'Magnetism and Matter', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-20', name: 'Electromagnetic Induction', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-21', name: 'Alternating Current', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-22', name: 'Electromagnetic Waves', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-23', name: 'Ray Optics and Optical Instruments', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-24', name: 'Wave Optics', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-25', name: 'Dual Nature of Radiation and Matter', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-26', name: 'Atoms', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-27', name: 'Nuclei', subject: 'Physics', classLevel: 12, group: null },
  { id: 'phy-28', name: 'Semiconductor Electronics: Materials, Devices and Simple Circuits', subject: 'Physics', classLevel: 12, group: null },

  // CHEMISTRY (30 chapters: Physical, Inorganic, Organic)
  { id: 'chem-01', name: 'Some Basic Concepts of Chemistry', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-02', name: 'Structure of Atom', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-03', name: 'Classification of Elements and Periodicity in Properties', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-04', name: 'Chemical Bonding and Molecular Structure', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-05', name: 'States of Matter', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-06', name: 'Thermodynamics', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-07', name: 'Equilibrium', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-08', name: 'Redox Reactions', subject: 'Chemistry', classLevel: 11, group: 'Physical' },
  { id: 'chem-09', name: 'Hydrogen', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-10', name: 'The s-Block Elements', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-11', name: 'The p-Block Elements (Group 13 and 14)', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-12', name: 'Organic Chemistry: Some Basic Principles and Techniques', subject: 'Chemistry', classLevel: 11, group: 'Organic' },
  { id: 'chem-13', name: 'Hydrocarbons', subject: 'Chemistry', classLevel: 11, group: 'Organic' },
  { id: 'chem-14', name: 'Environmental Chemistry', subject: 'Chemistry', classLevel: 11, group: 'Inorganic' },
  { id: 'chem-15', name: 'The Solid State', subject: 'Chemistry', classLevel: 12, group: 'Physical' },
  { id: 'chem-16', name: 'Solutions', subject: 'Chemistry', classLevel: 12, group: 'Physical' },
  { id: 'chem-17', name: 'Electrochemistry', subject: 'Chemistry', classLevel: 12, group: 'Physical' },
  { id: 'chem-18', name: 'Chemical Kinetics', subject: 'Chemistry', classLevel: 12, group: 'Physical' },
  { id: 'chem-19', name: 'Surface Chemistry', subject: 'Chemistry', classLevel: 12, group: 'Physical' },
  { id: 'chem-20', name: 'General Principles and Processes of Isolation of Elements (Metallurgy)', subject: 'Chemistry', classLevel: 12, group: 'Inorganic' },
  { id: 'chem-21', name: 'The p-Block Elements (Group 15 to 18)', subject: 'Chemistry', classLevel: 12, group: 'Inorganic' },
  { id: 'chem-22', name: 'The d- and f-Block Elements', subject: 'Chemistry', classLevel: 12, group: 'Inorganic' },
  { id: 'chem-23', name: 'Coordination Compounds', subject: 'Chemistry', classLevel: 12, group: 'Inorganic' },
  { id: 'chem-24', name: 'Haloalkanes and Haloarenes', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-25', name: 'Alcohols, Phenols and Ethers', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-26', name: 'Aldehydes, Ketones and Carboxylic Acids', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-27', name: 'Amines', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-28', name: 'Biomolecules', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-29', name: 'Polymers', subject: 'Chemistry', classLevel: 12, group: 'Organic' },
  { id: 'chem-30', name: 'Chemistry in Everyday Life', subject: 'Chemistry', classLevel: 12, group: 'Organic' },

  // BIOLOGY (36 chapters: Botany, Zoology)
  { id: 'bio-01', name: 'The Living World', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-02', name: 'Biological Classification', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-03', name: 'Plant Kingdom', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-04', name: 'Animal Kingdom', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-05', name: 'Morphology of Flowering Plants', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-06', name: 'Anatomy of Flowering Plants', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-07', name: 'Structural Organisation in Animals', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-08', name: 'Cell: The Unit of Life', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-09', name: 'Biomolecules', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-10', name: 'Cell Cycle and Cell Division', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-11', name: 'Transport in Plants', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-12', name: 'Mineral Nutrition', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-13', name: 'Photosynthesis in Higher Plants', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-14', name: 'Respiration in Plants', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-15', name: 'Plant Growth and Development', subject: 'Biology', classLevel: 11, group: 'Botany' },
  { id: 'bio-16', name: 'Digestion and Absorption', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-17', name: 'Breathing and Exchange of Gases', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-18', name: 'Body Fluids and Circulation', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-19', name: 'Excretory Products and their Elimination', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-20', name: 'Locomotion and Movement', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-21', name: 'Neural Control and Coordination', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-22', name: 'Chemical Coordination and Integration', subject: 'Biology', classLevel: 11, group: 'Zoology' },
  { id: 'bio-23', name: 'Reproduction in Organisms', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-24', name: 'Sexual Reproduction in Flowering Plants', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-25', name: 'Human Reproduction', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-26', name: 'Reproductive Health', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-27', name: 'Principles of Inheritance and Variation', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-28', name: 'Molecular Basis of Inheritance', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-29', name: 'Evolution', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-30', name: 'Human Health and Disease', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-31', name: 'Microbes in Human Welfare', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-32', name: 'Biotechnology: Principles and Processes', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-33', name: 'Biotechnology and its Applications', subject: 'Biology', classLevel: 12, group: 'Zoology' },
  { id: 'bio-34', name: 'Organisms and Populations', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-35', name: 'Ecosystem', subject: 'Biology', classLevel: 12, group: 'Botany' },
  { id: 'bio-36', name: 'Biodiversity and Conservation', subject: 'Biology', classLevel: 12, group: 'Botany' },
];

/**
 * Chapters outside the 94-chapter list (e.g. removed whole chapters from older papers).
 * Questions referencing these IDs appear in the yellow "Out of syllabus" folder at the bottom of that subject.
 */
export const REMOVED_LEGACY_CHAPTERS: ChapterConfig[] = [
  { id: 'phy-oos-comm', name: 'Communication Systems (Legacy)', subject: 'Physics', classLevel: 12, group: null, isRemovedChapter: true },
  { id: 'bio-oos-env', name: 'Environmental Issues (Legacy)', subject: 'Biology', classLevel: 12, group: 'Botany', isRemovedChapter: true },
  { id: 'bio-oos-food', name: 'Strategies for Enhancement in Food Production (Legacy)', subject: 'Biology', classLevel: 12, group: 'Botany', isRemovedChapter: true },
];

export const SUBJECTS: Subject[] = ['Physics', 'Chemistry', 'Biology'];

export const CHEMISTRY_GROUPS: ChemistryGroup[] = ['Physical', 'Inorganic', 'Organic'];

export const BIOLOGY_GROUPS: BiologyGroup[] = ['Botany', 'Zoology'];

export const CHAPTER_BY_ID: Record<string, ChapterConfig> = Object.fromEntries(
  [...CHAPTERS, ...REMOVED_LEGACY_CHAPTERS].map((c) => [c.id, c])
);

export const OFFICIAL_CHAPTER_IDS = new Set(CHAPTERS.map((c) => c.id));

export function getChaptersBySubject(subject: Subject): ChapterConfig[] {
  return CHAPTERS.filter((c) => c.subject === subject);
}

export function getChaptersByGroup(subject: Subject, group: string): ChapterConfig[] {
  return CHAPTERS.filter((c) => c.subject === subject && c.group === group);
}
