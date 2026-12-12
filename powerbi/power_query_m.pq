// ============================================================================
// Power BI Power Query (M) Script
// Connects Power BI Desktop to data/processed/student_performance_merged.csv
// ============================================================================

let
    // Update ProjectFolder to your local clone path
    ProjectFolder = "C:\path\to\student-performance-dashboard\data\processed\",
    Source = Csv.Document(
        File.Contents(ProjectFolder & "student_performance_merged.csv"),
        [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    ChangedTypes = Table.TransformColumnTypes(PromotedHeaders, {
        {"student_id", type text},
        {"full_name", type text},
        {"section", type text},
        {"gender", type text},
        {"email", type text},
        {"total_marks", type number},
        {"max_total_marks", Int64.Type},
        {"average_marks", type number},
        {"absent_subjects", Int64.Type},
        {"failed_subjects", Int64.Type},
        {"result_status", type text},
        {"overall_grade", type text},
        {"classes_held", Int64.Type},
        {"classes_attended", Int64.Type},
        {"attendance_pct", type number},
        {"attendance_status", type text},
        {"Chemistry Marks", type number},
        {"Computer Science Marks", type number},
        {"English Marks", type number},
        {"Mathematics Marks", type number},
        {"Physics Marks", type number},
        {"class_rank", Int64.Type},
        {"dense_class_rank", Int64.Type},
        {"pass_dense_rank", Int64.Type}
    })
in
    ChangedTypes
