import { motion } from 'framer-motion';
import { GraduationCapIcon, TrophyIcon, CameraIcon } from '@/components/icons';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';
import { AWARDS } from '@/content/awards';
import { reveal } from '@/lib/motion';

export function Awards() {
  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className="space-y-6"
    >
      <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground mb-6">Awards & Recognition</h2>

      <Accordion type="multiple" defaultValue={['academic', 'photography']} className="space-y-4">
        <AccordionItem value="academic" className="border rounded-lg">
          <AccordionTrigger className="px-4 py-3 hover:no-underline">
            <div className="flex items-center gap-2">
              <TrophyIcon className="act-cheer w-5 h-5 text-foreground" />
              <span className="font-medium text-foreground">Academic Awards</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="space-y-4">
              {AWARDS.academic.map((award, index) => (
                <div key={index} className="bg-muted p-4 rounded-lg">
                  <div className="flex items-start gap-3">
                    <GraduationCapIcon className="w-5 h-5 text-foreground mt-1" />
                    <div>
                      <h4 className="font-medium text-foreground">{award.title}</h4>
                      <p className="text-sm text-muted-foreground">{award.organization}</p>
                      {award.period && (
                        <p className="text-sm text-foreground">{award.period}</p>
                      )}
                      <p className="text-sm text-muted-foreground mt-1">{award.description}</p>
                      {award.periods && (
                        <ul className="mt-2 space-y-1">
                          {award.periods.map((period, i) => (
                            <li key={i} className="text-sm text-muted-foreground">• {period}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="photography" className="border rounded-lg">
          <AccordionTrigger className="px-4 py-3 hover:no-underline">
            <div className="flex items-center gap-2">
              <CameraIcon className="act-cheer w-5 h-5 text-foreground" />
              <span className="font-medium text-foreground">Photography Awards</span>
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-medium text-foreground">International Awards</h3>
                {AWARDS.photography.international.map((award, index) => (
                  <div key={index} className="bg-muted p-4 rounded-lg">
                    <h4 className="font-medium text-foreground">{award.title}</h4>
                    {award.achievement && (
                      <p className="text-sm text-muted-foreground mt-1">{award.achievement}</p>
                    )}
                    {award.achievements && (
                      <ul className="mt-2 space-y-1">
                        {award.achievements.map((achievement, i) => (
                          <li key={i} className="text-sm text-muted-foreground">• {achievement}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h3 className="font-medium text-foreground">Exhibitions</h3>
                {AWARDS.photography.exhibitions.map((exhibition, index) => (
                  <div key={index} className="bg-muted p-4 rounded-lg">
                    <h4 className="font-medium text-foreground">{exhibition.title}</h4>
                    <p className="text-sm text-muted-foreground mt-1">{exhibition.details}</p>
                  </div>
                ))}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </motion.div>
  );
}