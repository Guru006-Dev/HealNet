import Hospital from '../models/Hospital.js';
import Experience from '../models/Experience.js';
import cache from './cache.js';

// Case-insensitive comparison, so "apollo hospitals" finds "Apollo Hospitals"
const ANY_CASE = { locale: 'en', strength: 2 };

// Built-in hospitals that were renamed to the names experiences use; old name (lower case) -> new name
const RENAMED: Record<string, string> = {
    'aiims delhi': 'AIIMS',
    'fortis healthcare': 'Fortis Hospital',
};

/**
 * Returns the name an experience's hospital should be stored under: the listed hospital
 * whose name matches apart from case and spacing, or a newly listed one.
 * shortcut: apart from the RENAMED list, only case and spacing are matched, so other
 * name variants stay separate; merging more needs a longer list or a person to review.
 */
export const resolveHospitalName = async (name: string, city?: string): Promise<string> => {
    const spaced = name.trim().replace(/\s+/g, ' ');
    const clean = RENAMED[spaced.toLowerCase()] ?? spaced;
    const findListed = () => Hospital.findOne({ name: clean }).collation(ANY_CASE);

    const listed = await findListed();
    if (listed) return listed.name;
    try {
        await Hospital.create(city?.trim() ? { name: clean, city: city.trim() } : { name: clean });
        cache.del('all_hospitals');
        return clean;
    } catch (error: any) {
        if (error.code !== 11000) throw error;
        return (await findListed())?.name ?? clean; // listed by a request that ran at the same time
    }
};

/** Re-files experiences saved before names were matched. Returns how many changed. */
export const syncHospitalNames = async (): Promise<number> => {
    let changed = 0;
    // Rename built-in hospitals first, merging into a listing experiences already created
    for (const [oldName, newName] of Object.entries(RENAMED)) {
        const old = await Hospital.findOne({ name: oldName }).collation(ANY_CASE);
        if (!old) continue;
        const current = await Hospital.findOne({ name: newName }).collation(ANY_CASE);
        if (current) {
            const { city, state, address, website } = old;
            await Hospital.updateOne({ _id: current._id }, { city, state, address, website });
            await old.deleteOne();
        } else {
            old.name = newName;
            await old.save();
        }
        cache.del('all_hospitals');
    }
    for await (const exp of Experience.find().sort({ _id: 1 }).select('hospital city')) {
        const name = await resolveHospitalName(exp.hospital, exp.city);
        if (name !== exp.hospital) {
            await Experience.updateOne({ _id: exp._id }, { hospital: name });
            changed++;
        }
    }
    return changed;
};
