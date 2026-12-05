import { enrollments, users } from "./mongo";
import { displayNames } from "./status";

/** A course's enrolled students with the label to show for each ("Nicha", "Nicha (2)"). */
export async function courseMembers(courseId: string) {
  const enrolled = await (await enrollments()).find({ courseId }).toArray();
  const names = await (await users()).find({ _id: { $in: enrolled.map((e) => e.studentId) } }, { projection: { name: 1 } }).toArray();
  const nameOf = new Map(names.map((u) => [u._id, u.name]));
  const members = enrolled.flatMap((e) => {
    const name = nameOf.get(e.studentId);
    return name ? [{ studentId: e.studentId, studentName: name, joinedAt: e.joinedAt }] : [];
  });
  const labels = displayNames(members);
  return members.map((m) => ({ studentId: m.studentId, label: labels.get(m.studentId) ?? m.studentName }));
}
