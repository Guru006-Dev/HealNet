import Hospital from '../models/Hospital.js';
import Experience from '../models/Experience.js';
import cache from './cache.js';

// Case-insensitive comparison, so "apollo hospitals" finds "Apollo Hospitals"
const ANY_CASE = { locale: 'en', strength: 2 };

/**
 * Returns the name an experience's hospital should be stored under: the listed hospital
 * whose name matches apart from case and spacing, or a newly listed one.
 * shortcut: only case and spacing are matched, so "AIIMS" and "AIIMS Delhi" stay separate;
 * merging those needs an alias list or a person to review.
 */
export const resolveHospitalName = async (name: string, city?: string): Promise<string> => {
    const clean = name.trim().replace(/\s+/g, ' ');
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
    for await (const exp of Experience.find().sort({ _id: 1 }).select('hospital city')) {
        const name = await resolveHospitalName(exp.hospital, exp.city);
        if (name !== exp.hospital) {
            await Experience.updateOne({ _id: exp._id }, { hospital: name });
            changed++;
        }
    }
    return changed;
};
