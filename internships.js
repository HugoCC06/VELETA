/* Veleta Careers: UK summer internships and spring weeks.
   Opening dates come from Trackr's public 2027 timelines (the-trackr.com) and Gradcracker listings, checked on VELETA_CHECKED.
   Each row: R(firm, programme, sector, kind, opens, closes, estimate, firstYears, link)
   sector: IB investment banking, AM asset management, HF hedge funds, PC private capital, MT markets & trading
   kind:   'summer' or 'spring'
   opens/closes: 'YYYY-MM-DD' ('' if no closing date was published, 'ongoing' if the firm says applications stay open)
   estimate: 1 when the opening date is a forecast from last year's date
   firstYears: 1 when first-year students can apply to a summer internship
   link: the firm's careers page ('' to fall back to a search link)
   The board works out the columns from today's date, and rolls closed programmes
   into "Opening soon" about four months before last year's opening date. */
window.VELETA_CHECKED='2026-12-08';
window.VELETA_SOURCE='https://app.the-trackr.com/uk-finance/summer-internships';
(function(){
const U={
 'Goldman Sachs':'https://higher.gs.com/',
 'J.P. Morgan':'https://www.jpmorganchase.com/careers/explore-opportunities/students-and-graduates',
 'Morgan Stanley':'https://www.morganstanley.com/people/students-graduates',
 'Santander CIB':'https://www.santandercib.com/about-us/careers/graduates-young-talent',
 'Rothschild & Co':'https://www.rothschildandco.com/en/careers/students-and-graduates/opportunities/',
 'Lazard':'https://www.lazard.com/careers/students',
 'Evercore':'https://www.evercore.com/careers/students-graduates/students-graduates-europe-asia/',
 'PJT Partners':'https://www.pjtpartners.com/careers/students',
 'Moelis & Company':'https://www.moelis.com/careers/explore-opportunities/',
 'Houlihan Lokey':'https://hl.com/careers/early-careers/internships-europe/',
 'DC Advisory':'https://www.dcadvisory.com/careers/',
 'Lincoln International':'https://www.lincolninternational.com/careers-and-culture/careers/campus-early-careers/',
 'Schroders':'https://www.schroders.com/en/about-us/careers/interns/',
 'Man Group':'https://www.man.com/students-and-graduates',
 'Perella Weinberg':'https://pwpartners.com/careers/intern-graduate-recruitment/'
};
const out=[];
function R(f,n,s,p,o,c,e,y,u){out.push({id:(f+'-'+n).toLowerCase().replace(/[^a-z0-9]+/g,'-'),f,n,s,p,o,c:c||'',e:e||0,y:y||0,u:u||U[f]||''})}

/* ---------- Summer internships 2027 (applications opened in 2026) ---------- */
R('Point72','Academy Investment Summer Internship 2027','HF','summer','2026-03-02');
R('Capula Investment Management','Trading & Research Summer Internship 2027','HF','summer','2026-04-03');
R('Citadel','2027 Associate Intern','HF','summer','2026-05-21');
R('Citadel Securities','Trading & Quant Internship 2027','MT','summer','2026-05-21');
R('D.E. Shaw','Trader/Analyst Intern, London','HF','summer','2026-06-01');
R('GIC','Internship Programme 2027','AM','summer','2026-06-11','',0,1);
R('Blackstone','2027 Summer Analyst','PC','summer','2026-06-15');
R('BlackRock','2027 Summer Internship Program, EMEA','AM','summer','2026-06-30','2026-09-30');
R('Virtu Financial','Summer Internship 2027','MT','summer','2026-07-01');
R('DRW','Summer Internship 2027','MT','summer','2026-07-13');
R('Jump Trading','Summer Internship 2027','MT','summer','2026-07-13');
R('Susquehanna','Summer Internship 2027','MT','summer','2026-07-15');
R('G-Research','Summer Internship 2027','MT','summer','2026-07-23');
R('Millennium','Summer Internship 2027','HF','summer','2026-07-31');
R('IMC Trading','Summer Internship 2027','MT','summer','2026-07-31');
R('Jane Street','Summer Internship 2027','MT','summer','2026-08-03');
R('Bank of America','Global Corporate & Investment Banking Summer 2027 Analyst','IB','summer','2026-08-03','',0,0,'https://www.gradcracker.com/hub/236/bank-of-america/work-placement-internship/82276/global-corporate-and-investment-banking-summer-2027-analyst');
R('Hudson River Trading','Summer Internship 2027','MT','summer','2026-08-04');
R('Qatalyst Partners','2027 M&A Advisory Summer Internship','IB','summer','2026-08-05');
R('SMBC','Summer Internship 2027','IB','summer','2026-08-07');
R('Centerview Partners','2027 Summer Internship Programme','IB','summer','2026-08-12','2026-11-05');
R('Goldman Sachs','2027 Summer Analyst Programme','IB','summer','2026-08-15');
R('UBS','2027 Summer Internship','IB','summer','2026-08-17');
R('Standard Chartered','Internship Programme UK 2027','IB','summer','2026-08-17');
R('BNP Paribas','2027 Summer Internship Programme','IB','summer','2026-08-18');
R('Rothschild & Co','2027 Summer Internship','IB','summer','2026-08-19');
R('Ares Management','Summer Internship 2027','PC','summer','2026-08-19');
R('Barclays','Banking Summer Internship Programme 2027','IB','summer','2026-08-20','2026-09-25',0,0,'https://www.gradcracker.com/hub/180/barclays/work-placement-internship/83461/banking-summer-internship-programme-2027');
R('Optiver','Summer Internship 2027','MT','summer','2026-08-20');
R('Perella Weinberg','Summer Internship 2027','IB','summer','2026-08-21');
R('Santander CIB','Summer Internship Program 2027','IB','summer','2026-08-23','',1);
R('Franklin Templeton','Summer Internship 2027','AM','summer','2026-08-23');
R('CD&R','Summer Internship 2027','PC','summer','2026-08-24');
R('Guggenheim Partners','Summer Internship 2027','IB','summer','2026-08-24');
R('Ardea Partners','Summer Internship 2027','IB','summer','2026-08-25');
R('Wells Fargo','Summer Internship 2027','IB','summer','2026-08-26');
R('Schroders','Summer Internship 2027','AM','summer','2026-08-28');
R('Fenchurch Advisory','2027 Summer Internship Programme','IB','summer','2026-08-31','2026-10-11');
R('Greenhill','2027 Summer Internship','IB','summer','2026-08-31','2026-10-11');
R('J.P. Morgan','Summer Internship 2027','IB','summer','2026-08-31');
R('Nomura','Summer Internship 2027','IB','summer','2026-08-31');
R('PIMCO','Summer Internship 2027','AM','summer','2026-08-31');
R('PJT Partners','2027 Summer Analyst','IB','summer','2026-08-31','2026-10-04');
R('Evercore','Summer Internship 2027','IB','summer','2026-09-01','2026-10-11');
R('Macquarie Group','Summer Internship 2027','IB','summer','2026-09-01');
R('Tower Research Capital','Summer Internship 2027','MT','summer','2026-09-01');
R('William Blair','Summer Internship 2027','IB','summer','2026-09-01');
R('Maven Securities','Summer Internship 2027','MT','summer','2026-09-01');
R('DC Advisory','Summer Internship 2027','IB','summer','2026-09-01');
R('Capital Group','Summer Internship 2027','AM','summer','2026-09-01');
R('Marshall Wace','Summer Internship 2027','HF','summer','2026-09-02');
R('Raymond James','Summer Internship 2027','IB','summer','2026-09-02','',1);
R('XTX Markets','Summer Internship 2027','MT','summer','2026-09-02','',1);
R('Harris Williams','Summer Internship 2027','IB','summer','2026-09-03');
R('Houlihan Lokey','2027 Summer Financial Analyst','IB','summer','2026-09-07');
R('Société Générale','2027 Summer Internship Programme','IB','summer','2026-09-07');
R('Qube Research & Technologies','Summer Internship 2027','MT','summer','2026-09-08');
R('Rede Partners','Summer Internship 2027','PC','summer','2026-09-08','',1);
R('MUFG','2027 Summer Analyst Programme','IB','summer','2026-09-09');
R('Lazard','2027 Summer Internship','IB','summer','2026-09-09');
R('Lincoln International','UK Summer Internship Programme 2027','IB','summer','2026-09-09','2026-10-09');
R('General Atlantic','2027 Summer Analyst','PC','summer','2026-09-10','',1);
R('BNY','2027 Summer Internship Program, Investments','AM','summer','2026-09-15','ongoing',0,0,'https://www.gradcracker.com/hub/1489/bny/work-placement-internship/83479/2027-bny-summer-internship-program-investments');
R('CIBC','Summer Internship 2027','IB','summer','2026-09-21');
R('Moelis & Company','Summer Analyst 2027','IB','summer','2026-09-23');
R('Brevan Howard','Summer Internship 2027','HF','summer','2026-09-24');
R('Man Group','Summer Internship 2027','HF','summer','2026-09-28');
R('TD Securities','Summer Internship 2027','IB','summer','2026-09-28');
R('NatWest Markets','Summer Internship 2027','MT','summer','2026-09-28');
R('Balyasny','Summer Internship 2027','HF','summer','2026-09-29');
R('Norges Bank Investment Management','Summer Internship 2027','AM','summer','2026-09-29');
R('Quadrature','Summer Internship 2027','HF','summer','2026-09-30','',1);
R('HSBC','Summer Internship 2027','IB','summer','2026-10-01');
R('Squarepoint Capital','2027 Summer Internship Programme','MT','summer','2026-10-02');
R('Schonfeld','Summer Internship 2027','HF','summer','2026-10-04');
R('Jefferies','Summer Internship 2027','IB','summer','2026-10-05');
R('Peel Hunt','Summer Internship 2027','IB','summer','2026-10-05');
R('Investec','Summer Internship 2027','IB','summer','2026-10-05');
R('Scotiabank','Summer Internship 2027','IB','summer','2026-10-05');
R('Deutsche Bank','Summer Internship 2027','IB','summer','2026-10-06');
R('Fidelity International','Summer Internship 2027','AM','summer','2026-10-06');
R('Piper Sandler','Summer Internship 2027','IB','summer','2026-10-06','',1);
R('Sixth Street','Summer Internship 2027','PC','summer','2026-10-06');
R('PGIM','Summer Internship 2027','AM','summer','2026-10-06');
R('Flow Traders','Summer Internship 2027','MT','summer','2026-10-08');
R('BMO Capital Markets','2027 Investment Banking Summer Intern','IB','summer','2026-10-08','',0,1);
R('Morgan Stanley','Summer Analyst 2027','IB','summer','2026-10-12');
R('RBC Capital Markets','Summer Internship 2027','IB','summer','2026-10-12');
R('StepStone Group','Summer Internship 2027','PC','summer','2026-10-14');
R('DWS','Summer Internship 2027','AM','summer','2026-10-16');
R('Soros Fund Management','Summer Internship 2027','HF','summer','2026-10-17','',1);
R('Citi','Summer Internship 2027','IB','summer','2026-10-19');
R('Caledonia Investments','2027 Summer Internship','AM','summer','2026-10-19','',0,1);
R('Crédit Agricole','2027 Summer Internship','IB','summer','2026-10-22','',0,1);
R('ExodusPoint','Summer Internship 2027','HF','summer','2026-10-23','',1);
R('Tudor Group','Summer Internship 2027','HF','summer','2026-10-27');
R('EQT','Summer Internship 2027','PC','summer','2026-10-28');
R('Scotiabank','2027 UK Summer Internship (first years)','IB','summer','2026-11-08','',0,1);
/* summer 2028 programmes that open early in 2027 */
R('Da Vinci Trading','Quant Trading Intern (May 2028)','MT','summer','2027-01-16','',1,1);
R('Millennium','Investment Internship 2028','HF','summer','2027-02-27','',1,1);
R('Point72','2028 Academy Investment Summer Internship','HF','summer','2027-03-02','',1,1);
R('Aquatic Capital Management','Quantitative Researcher Intern (Summer 2028)','HF','summer','2027-04-04','',1,1);
R('Capula Investment Management','2028 Trading and Research Summer Internship','HF','summer','2027-04-30','',1,1);

/* ---------- Spring weeks 2027 ---------- */
R('BlackRock','2027 Spring Insight Event, EMEA','AM','spring','2026-06-30','2026-12-04');
R('Jefferies','2027 Spring Week Programme','IB','spring','2026-08-31');
R('Nomura','Women’s Immersion Programme','IB','spring','2026-08-31');
R('G-Research','Spring into Quant Finance 2027','MT','spring','2026-09-01');
R('Wells Fargo','Spring Week 2027','IB','spring','2026-09-04');
R('Blackstone','2027 Spring Insight Program','PC','spring','2026-09-17');
R('Blackstone','2027 Future Leaders Program','PC','spring','2026-09-21');
R('Optiver','FutureFocus: Quants 2027','MT','spring','2026-09-28');
R('Rothschild & Co','2027 Spring Insight Programme','IB','spring','2026-09-29','2026-11-01',0,0,'https://www.rothschildandco.com/en/careers/students-and-graduates/early-insight/');
R('Point72','Academy Spring Insight Programme','HF','spring','2026-09-29');
R('UBS','2027 Tomorrow’s Talent & Spring Insight Program','IB','spring','2026-10-01');
R('Susquehanna','Discovery Programme 2027','MT','spring','2026-10-01');
R('J.P. Morgan','2027 Spring Into JPMorganChase','IB','spring','2026-10-02','2026-11-01');
R('Evercore','Advisory Spring Week 2027','IB','spring','2026-10-05');
R('Citadel','Discover Citadel','HF','spring','2026-10-05');
R('GSA Capital','Women in Trading Insight Programme 2027','MT','spring','2026-10-08');
R('Maven Securities','Women in Trading Spring Week 2027','MT','spring','2026-10-09');
R('Macquarie Group','2027 Spring Insight Programme','IB','spring','2026-10-12');
R('Bank of America','Spring Insight Program 2027','IB','spring','2026-10-12');
R('Standard Chartered','Insight Programme 2027','IB','spring','2026-10-16');
R('Lazard','2027 Spring Insight Programme','IB','spring','2026-10-19');
R('Houlihan Lokey','2027 Spring Insight Week, Corporate Finance','IB','spring','2026-10-26','2026-11-29',0,0,'https://hl.com/careers/early-careers/how-to-apply/');
R('BNP Paribas','2027 Spring Insight Programme','IB','spring','2026-10-26');
R('Citi','2027 Spring Insight, First Year Programme','IB','spring','2026-10-27');
R('Dare','Spring Insight Week 2027','MT','spring','2026-10-29');
R('Deutsche Bank','Spring Into Banking Programme 2027','IB','spring','2026-11-02');
R('Morgan Stanley','2027 Company and ISG Spring Insight Event','IB','spring','2026-11-04','',0,0,'https://www.morganstanley.com/people-opportunities/students-graduates/programs/institutional-securities/spring-internship-emea');
R('HSBC','2027 Spring Insight Programme','IB','spring','2026-11-05','2026-12-02');
R('RBC Capital Markets','STEM into Spring','IB','spring','2026-11-15');
R('Perella Weinberg','2027 Advisory Prep Programme','IB','spring','2026-11-17');
R('D.E. Shaw','London Insight Programme 2027','HF','spring','2026-11-18');
R('Santander CIB','Spring Insight Programme 2027','IB','spring','2026-11-23');
R('Barclays','Discovery Programme 2027','IB','spring','2026-12-01');
R('Citi','Black Heritage Insight Programme 2027','IB','spring','2026-12-01');
R('Fidelity International','2027 Spring Insight Programme','AM','spring','2026-12-01');
R('Fidelity International','2027 Women in Investment Management Spring Insight','AM','spring','2026-12-01');
R('Piper Sandler','2027 Spring Week Programme','IB','spring','2026-12-01');
R('Houlihan Lokey','2027 Black Heritage Investment Banking Insight','IB','spring','2026-12-05');
R('DRW','Discover DRW','MT','spring','2026-12-15','',1);
R('RBC Capital Markets','2027 Spring Insight Programme','IB','spring','2026-12-15','',1);
R('Rede Partners','Spring into Rede Insight Programme 2027','PC','spring','2026-12-16','',1);
R('Barings','2027 See the Possibilities Programme','AM','spring','2027-01-13','',1);
R('Houlihan Lokey','2027 Women in Banking Insight Day','IB','spring','2027-01-13','',1);
R('IMC Trading','Launchpad Programme, Trading','MT','spring','2027-01-16','',1);
R('Glencore','2027 Commodities Spring Week','MT','spring','2027-01-23','',1);
R('PJT Partners','2027 Spring Insight Programme','IB','spring','2027-01-23','',1);
R('Citadel','Fixed Income and Macro Central Bank Challenge','HF','spring','2027-01-27','',1);
R('Ares Management','Exploring Ares: Diversity in Alternative Investing','PC','spring','2027-02-02','',1);
R('Hudson River Trading','Explore HRT','MT','spring','2027-02-06','',1);
R('Millennium','Meet Millennium','HF','spring','2027-02-10','',1);
R('Capula Investment Management','Discover Capula Insight Day','HF','spring','2027-02-11','',1);
R('PIMCO','PIMCO Prep 2027','AM','spring','2027-02-25','',1);
R('TD Securities','Spring Insight Day','IB','spring','2027-03-02','',1);
R('Schroders','2027 Spring Insight Programme','AM','spring','2027-03-03','',1);
R('Citi','2027 Citi Insight Programme','IB','spring','2027-03-04','',1);
R('BP','Discovery Week 2027','MT','spring','2027-03-05','',1);
R('Ardea Partners','Women’s Insight Day 2027','IB','spring','2027-03-08','',1);
R('Marshall Wace','Women in Quant Investing, Spring Insights Day 2027','HF','spring','2027-03-16','',1);
R('NatWest Markets','Insight Experience','MT','spring','2027-03-31','',1);

window.VELETA_INTERNSHIPS=out;
})();
