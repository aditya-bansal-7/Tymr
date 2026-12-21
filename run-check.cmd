cd C:\Users\adibn\OneDrive\Desktop\tymr
npx tsc --noEmit 2>&1 | findstr /R "^.*src\[" > project-errors.txt
type project-errors.txt