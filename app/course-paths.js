export const coursePath = (course) => '/courses/' + course.id;
export const modulePath = (course, mod) => coursePath(course) + '/modules/' + mod.id;
export const startPath = (course, kind, entry) =>
  coursePath(course) + '/' + kind + '/' + entry.id + '/start';
export const entriesFor = (course, kind) => (kind === 'quiz' ? course.modules : course.exams);
