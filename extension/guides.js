/* Official reference links. The titles identify the degree or application stage each page covers. */
(() => {
  const references = [
    {
      names: ["Columbia University", "Columbia Engineering"],
      title: "Biomedical Engineering PhD and MS/PhD tracks",
      url: "https://www.engineering.columbia.edu/biomedical-engineering/academics/graduate/phd",
      items: ["Choose the BME track that matches your prior degree. Applicants entering with a bachelor's degree can apply to the MS leading to PhD track."],
    },
    {
      names: ["Michigan State University"],
      title: "Biomedical Engineering PhD application checklist",
      url: "https://engineering.msu.edu/academics/majors-degrees/biomedical-engineering-phd",
      items: ["Prepare a CV, separate academic and personal statements, and three recommendations. See the department's instructions for official transcripts."],
    },
    {
      names: ["Stanford University"],
      title: "Bioengineering graduate application instructions",
      url: "https://bioengineering.stanford.edu/academics-admission/graduate-admission/how-apply",
      items: ["Fall 2027 entry asks for three letters, a CV, transcript scans with grading keys, and a statement of purpose of up to three pages."],
    },
    {
      names: ["MIT", "Massachusetts Institute of Technology"],
      title: "Biological Engineering PhD application instructions",
      url: "https://be.mit.edu/graduate-program/how-do-i-apply/",
      items: ["Enter names and emails for at least three letter writers. Prepare scanned transcripts and an applicant statement."],
    },
    {
      names: ["University of Cambridge"],
      title: "Engineering PhD application and references",
      url: "https://www.postgraduate.study.cam.ac.uk/courses/directory/egegpdpeg/apply",
      items: ["Name at least one prospective supervisor and include a short statement of research interests. Your referees must submit their references to complete the application."],
    },
    {
      names: ["University of Oxford", "Oxford University"],
      title: "Engineering Science DPhil supporting documents",
      url: "https://www.ox.ac.uk/admissions/graduate/courses/dphil-engineering-science",
      items: ["Register three referees, including at least one academic. Prepare official transcripts, a CV, and a 1,000 to 1,500 word research proposal."],
    },
    {
      names: ["ETH Zurich", "ETH Zürich"],
      title: "Doctoral registration documents",
      url: "https://ethz.ch/en/doctorate/registration-admission/erforderliche-anmeldeunterlagen.html",
      items: ["For doctoral registration, check which supervision confirmation and degree documents apply to you. Documents outside the four accepted languages need an official translation."],
    },
    {
      names: ["EPFL", "École polytechnique fédérale de Lausanne"],
      title: "Doctoral admission criteria and application",
      url: "https://www.epfl.ch/education/admission/admission-2/phd-admission-criteria-and-application/",
      items: ["Provide three referees and allow time after submission for them to respond by the deadline. Prepare degree and grade records, a statement of objectives, and identity documentation."],
    },
  ];
  GF.programGuides = university => references.filter(({ names }) =>
    names.some(name => name.toLowerCase() === String(university).trim().toLowerCase()));
})();
